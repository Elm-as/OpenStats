"""
Compteur de calcul par compte (mode SaaS).

- Chaque requête qui lance un calcul est chronométrée et enregistrée
  (table `calculs`), y compris les réponses en flux : le chrono s'arrête
  quand le flux se termine.
- Un compte ne lance qu'un calcul lourd à la fois. Le verrou vit dans Redis
  quand il est là (plusieurs processus serveur), sinon en mémoire.
- Une limite mensuelle optionnelle (CALCUL_MAX_MINUTES_PAR_MOIS, 0 = sans
  limite) refuse un nouveau calcul une fois le crédit épuisé.

Hors mode SaaS, rien n'est compté.
"""

from __future__ import annotations

import logging
import threading
import time
from datetime import datetime, timezone

from flask import current_app, g, jsonify, request

from app.extensions import db

logger = logging.getLogger(__name__)

# Écritures qui ne calculent rien : jamais comptées.
SANS_CALCUL = {
    "api_v1.register", "api_v1.login", "api_v1.request_code", "api_v1.verify_code",
    "api_v1.upload_dataset", "api_v1.copy_dataset", "api_v1.restore_dataset_version",
    "api_v1.set_excluded_columns", "api_v1.set_information_contract", "api_v1.update_column_type",
    "api_v1.create_workspace", "api_v1.update_workspace", "api_v1.add_workspace_member",
    "api_v1.save_extension", "api_v1.import_marketplace_item", "api_v1.share_canvas",
    "api_v1.export_canvas_code", "api_v1.add_report_figure",
    "api_v1.cancel_job_route", "api_v1.rename_dataset", "api_v1.save_flux",
    "api_v1.submit_job_route",  # compté par le worker, au vrai temps de calcul
}

# Calculs lourds : un seul à la fois par compte.
LOURDS = {
    "api_v1.train_models", "api_v1.auto_pipeline_execute",
    "api_v1.run_canvas_pipeline", "api_v1.stream_canvas_pipeline",
    "api_v1.run_methodology", "api_v1.stream_methodology",
    "api_v1.monte_carlo_route", "api_v1.sensitivity_analysis_route", "api_v1.stress_test_route",
    "api_v1.run_extension", "api_v1.run_extension_code",
    "api_v1.generate_report", "api_v1.professional_report",
    "api_v1.run_timeseries", "api_v1.run_multivariate_timeseries", "api_v1.run_panel_analysis",
}

DUREE_MAX_VERROU = 30 * 60  # secondes : un verrou oublié expire seul

_verrous_locaux: dict[str, float] = {}
_verrous_lock = threading.Lock()


def saas_actif() -> bool:
    return bool(current_app.config.get("SAAS_MODE", False))


def est_compte(endpoint: str | None, methode: str) -> bool:
    return methode in ("POST", "PUT", "PATCH") and bool(endpoint) and endpoint not in SANS_CALCUL


# ── Verrou « un calcul lourd à la fois » ─────────────────────

def _redis():
    try:
        from app.tasks import get_redis
        return get_redis()
    except Exception:
        return None


def prendre_verrou(user_id: str) -> bool:
    cle = f"openstats:calcul:{user_id}"
    client = _redis()
    if client is not None:
        return bool(client.set(cle, "1", nx=True, ex=DUREE_MAX_VERROU))
    maintenant = time.monotonic()
    with _verrous_lock:
        echeance = _verrous_locaux.get(cle)
        if echeance and echeance > maintenant:
            return False
        _verrous_locaux[cle] = maintenant + DUREE_MAX_VERROU
        return True


def rendre_verrou(user_id: str) -> None:
    cle = f"openstats:calcul:{user_id}"
    client = _redis()
    if client is not None:
        client.delete(cle)
        return
    with _verrous_lock:
        _verrous_locaux.pop(cle, None)


# ── Consommation ─────────────────────────────────────────────

def debut_du_mois(maintenant: datetime | None = None) -> datetime:
    maintenant = maintenant or datetime.now(timezone.utc)
    return maintenant.replace(day=1, hour=0, minute=0, second=0, microsecond=0)


def secondes_du_mois(user_id: str) -> float:
    from app.models.calcul import Calcul

    total = (
        db.session.query(db.func.coalesce(db.func.sum(Calcul.secondes), 0.0))
        .filter(Calcul.user_id == user_id, Calcul.debut >= debut_du_mois())
        .scalar()
    )
    return float(total or 0.0)


def enregistrer(user_id: str, nature: str, secondes: float) -> None:
    from app.models.calcul import Calcul

    try:
        db.session.add(Calcul(user_id=user_id, nature=nature[:80], secondes=round(secondes, 3)))
        db.session.commit()
    except Exception:
        db.session.rollback()
        logger.exception("Calcul non enregistré pour %s", user_id)


# ── Branchement sur l'API ────────────────────────────────────

def avant_calcul():
    """`before_request` du blueprint API, placé après le contrôle d'accès."""
    if not saas_actif() or not est_compte(request.endpoint, request.method):
        return None
    user = getattr(g, "current_user", None)
    if user is None:
        return None

    limite = int(current_app.config.get("CALCUL_MAX_MINUTES_PAR_MOIS", 0) or 0)
    if limite and secondes_du_mois(user.id) >= limite * 60:
        return jsonify({
            "error": f"Vous avez utilisé vos {limite} minutes de calcul de ce mois-ci.",
            "code": "quota_calcul",
        }), 403

    if request.endpoint in LOURDS:
        if not prendre_verrou(user.id):
            return jsonify({
                "error": "Un calcul est déjà en cours sur votre compte. Attendez qu'il se termine.",
                "code": "calcul_en_cours",
            }), 429
        g.calcul_verrou = True

    g.calcul_debut = time.perf_counter()
    g.calcul_user = user.id
    return None


def _terminer(app, user_id: str, nature: str, debut: float, verrou: bool) -> None:
    secondes = time.perf_counter() - debut
    with app.app_context():
        if verrou:
            rendre_verrou(user_id)
        enregistrer(user_id, nature, secondes)


def apres_calcul(response):
    """`after_request` : arrête le chrono à la fin de la réponse, flux compris."""
    debut = g.pop("calcul_debut", None)
    if debut is None:
        return response
    user_id = g.pop("calcul_user")
    verrou = g.pop("calcul_verrou", False)
    nature = request.endpoint.replace("api_v1.", "")
    app = current_app._get_current_object()
    fait = {"ok": False}

    def fin():
        if not fait["ok"]:
            fait["ok"] = True
            _terminer(app, user_id, nature, debut, verrou)

    response.call_on_close(fin)
    return response


def fin_de_requete(_exc=None):
    """`teardown_request` : si la réponse n'a jamais été produite, on libère le verrou."""
    if g.pop("calcul_verrou", False) and g.get("calcul_user"):
        rendre_verrou(g.calcul_user)
