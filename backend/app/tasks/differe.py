"""
Requêtes différées (mode SaaS + Celery) : les calculs lourds quittent le
serveur web et tournent dans un worker, sans réécrire chaque calcul.

Le serveur web enregistre la requête (route, paramètres, corps) dans un Job
et la confie à Celery. Le worker rejoue la même fonction de route avec le
même utilisateur.

- Réponse JSON (modèles, Automatique) : le serveur répond tout de suite
  202 {job_id, differe: true} ; l'interface interroge /jobs/<id> jusqu'au
  résultat.
- Réponse en flux (Flux, méthodologie) : le worker pousse chaque morceau
  dans Redis, le serveur web les relaie au navigateur. Le contrat SSE ne
  change pas pour l'interface.

Le worker enregistre le temps de calcul et rend le verrou « un calcul à la
fois » du compte quand il a fini.
"""

from __future__ import annotations

import logging
import time
from datetime import datetime, timezone

from flask import Response, current_app, g, jsonify, request, stream_with_context

from app.extensions import db

logger = logging.getLogger(__name__)

DIFFERES_JSON = {
    "api_v1.train_models",
    "api_v1.auto_pipeline_execute",
    "api_v1.run_canvas_pipeline",
}
DIFFERES_FLUX = {
    "api_v1.stream_canvas_pipeline",
    "api_v1.stream_methodology",
}

FIN_DE_FLUX = b"__openstats_fin__"
DUREE_FLUX = 60 * 60  # secondes de conservation des morceaux dans Redis
ATTENTE_MAX = 2 * 60 * 60  # le relais abandonne au-delà


def _cle_flux(job_id: str) -> str:
    return f"openstats:flux:{job_id}"


def _differe_actif() -> bool:
    if not current_app.config.get("SAAS_MODE", False):
        return False
    from app.tasks import is_async_available
    return is_async_available()


def differer():
    """`before_request` du blueprint API, placé après le compteur de calcul."""
    if request.endpoint not in DIFFERES_JSON | DIFFERES_FLUX or not _differe_actif():
        return None
    user = getattr(g, "current_user", None)
    if user is None:
        return None

    from app.models.job import Job
    from app.tasks.worker import executer_requete

    vues = dict(request.view_args or {})
    job = Job(
        user_id=user.id,
        dataset_id=vues.get("dataset_id"),
        task_type=request.endpoint.replace("api_v1.", "")[:50],
        status="pending",
        parameters={
            "endpoint": request.endpoint,
            "path": request.path,
            "view_args": vues,
            "query": request.query_string.decode("utf-8", "replace"),
            "body": request.get_json(silent=True),
            "flux": request.endpoint in DIFFERES_FLUX,
        },
    )
    db.session.add(job)
    db.session.commit()

    # Le worker compte le temps et rend le verrou : le serveur web ne le fait pas.
    g.pop("calcul_debut", None)
    g.pop("calcul_user", None)
    g.pop("calcul_verrou", None)

    try:
        tache = executer_requete.delay(job.id)
    except Exception:
        logger.exception("Envoi au worker impossible pour %s", job.id)
        from app.core.calcul import LOURDS, rendre_verrou
        if request.endpoint in LOURDS:
            rendre_verrou(user.id)
        job.status = "failed"
        job.error_message = "Envoi au worker impossible"
        db.session.commit()
        return jsonify({"error": "Le service de calcul est indisponible. Réessayez dans un instant.",
                        "code": "calcul_indisponible"}), 503
    job.celery_task_id = tache.id
    db.session.commit()

    if request.endpoint in DIFFERES_FLUX:
        return _relayer_flux(job.id)
    return jsonify({"job_id": job.id, "differe": True, "status": "pending"}), 202


def _relayer_flux(job_id: str) -> Response:
    from app.tasks import get_redis

    client = get_redis()
    cle = _cle_flux(job_id)

    def relais():
        debut = time.monotonic()
        while time.monotonic() - debut < ATTENTE_MAX:
            element = client.blpop(cle, timeout=15)
            if element is None:
                yield b": attente\n\n"  # garde la connexion ouverte
                continue
            morceau = element[1]
            if morceau == FIN_DE_FLUX:
                return
            yield morceau

    return Response(
        stream_with_context(relais()),
        mimetype="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


def executer(job_id: str) -> None:
    """Corps de la tâche Celery : rejoue la route dans le worker."""
    from app.core.calcul import enregistrer, rendre_verrou
    from app.core.calcul import LOURDS
    from app.models.job import Job
    from app.models.user import User

    job = db.session.get(Job, job_id)
    if job is None:
        return
    p = job.parameters or {}
    flux = bool(p.get("flux"))
    client = None
    if flux:
        from app.tasks import get_redis
        client = get_redis()

    job.status = "running"
    job.started_at = datetime.now(timezone.utc)
    db.session.commit()
    debut = time.perf_counter()
    app = current_app._get_current_object()

    try:
        with app.test_request_context(
            p["path"], method="POST", json=p.get("body"), query_string=p.get("query") or "",
        ):
            g.current_user = db.session.get(User, job.user_id)
            vue = app.view_functions[p["endpoint"]]
            reponse = app.make_response(vue(**(p.get("view_args") or {})))
            if flux:
                for morceau in reponse.response:
                    if isinstance(morceau, str):
                        morceau = morceau.encode("utf-8")
                    client.rpush(_cle_flux(job_id), morceau)
                    client.expire(_cle_flux(job_id), DUREE_FLUX)
                job.resultat_statut = reponse.status_code
            else:
                job.resultat_statut = reponse.status_code
                job.resultat = reponse.get_json(silent=True)
        job = db.session.get(Job, job_id)
        job.status = "completed" if (job.resultat_statut or 500) < 400 else "failed"
        job.progress = 100
    except Exception as exc:  # le calcul a planté : on le dit, sans détails internes
        logger.exception("Requête différée %s en échec", job_id)
        db.session.rollback()
        job = db.session.get(Job, job_id)
        job.status = "failed"
        job.resultat_statut = 500
        job.error_message = str(exc)[:500]
        job.resultat = {"error": "Le calcul a échoué. Réessayez ou simplifiez l'analyse."}
        if flux and client is not None:
            client.rpush(_cle_flux(job_id), b'data: {"type": "error", "error": "Le calcul a \xc3\xa9chou\xc3\xa9."}\n\n')
    finally:
        if flux and client is not None:
            client.rpush(_cle_flux(job_id), FIN_DE_FLUX)
            client.expire(_cle_flux(job_id), DUREE_FLUX)
        job.completed_at = datetime.now(timezone.utc)
        db.session.commit()
        enregistrer(job.user_id, job.task_type, time.perf_counter() - debut)
        if p.get("endpoint") in LOURDS:
            rendre_verrou(job.user_id)
