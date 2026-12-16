"""
Compteur de calcul par compte (mode SaaS).

- Chaque requête qui lance un calcul est chronométrée et enregistrée
  (table `calculs`), y compris les réponses en flux : le chrono s'arrête
  quand le flux se termine.
- Un compte lance autant de calculs lourds à la fois que sa formule le
  permet (1, ou 2 en Pro). Les places vivent dans Redis quand il est là
  (plusieurs processus serveur), sinon en mémoire.
- Les minutes du mois sont limitées par la formule (app/core/formules.py) :
  une fois le crédit épuisé, un nouveau calcul est refusé.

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
    "api_v1.creer_paiement", "api_v1.webhook_saspay", "api_v1.changer_mot_de_passe",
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

# Démarche « Rigoureuse » d'Auto : réservée aux formules payantes.
RESERVES_AUTO_COMPLET = {"api_v1.run_methodology", "api_v1.stream_methodology"}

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


def prendre_verrou(user_id: str, places: int = 1) -> str | None:
    """Prend une des `places` du compte. Renvoie la clé prise, ou None si tout est occupé."""
    client = _redis()
    for i in range(max(1, places)):
        cle = f"openstats:calcul:{user_id}:{i}"
        if client is not None:
            if client.set(cle, "1", nx=True, ex=DUREE_MAX_VERROU):
                return cle
            continue
        maintenant = time.monotonic()
        with _verrous_lock:
            echeance = _verrous_locaux.get(cle)
            if echeance and echeance > maintenant:
                continue
            _verrous_locaux[cle] = maintenant + DUREE_MAX_VERROU
            return cle
    return None


def rendre_verrou(cle: str | None) -> None:
    if not cle:
        return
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


def _duree(minutes: int) -> str:
    return f"{minutes // 60} h" if minutes >= 60 and minutes % 60 == 0 else f"{minutes} minutes"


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

    from app.core.formules import limites
    lim = limites(user.id)

    if request.endpoint in RESERVES_AUTO_COMPLET and not lim["auto_complet"]:
        return jsonify({
            "error": f"La démarche Rigoureuse n'est pas dans la formule {lim['nom']}. Passez à Étudiant ou Pro pour l'utiliser.",
            "code": "formule_requise",
        }), 403

    limite = lim["minutes_mois"]
    if limite and secondes_du_mois(user.id) >= limite * 60:
        return jsonify({
            "error": f"Vous avez utilisé vos {_duree(limite)} de calcul de ce mois-ci (formule {lim['nom']}). "
                     "Le compteur repart à zéro le 1er du mois, ou passez à une formule supérieure.",
            "code": "quota_calcul",
        }), 403

    if request.endpoint in LOURDS:
        cle = prendre_verrou(user.id, lim["calculs_simultanes"])
        if cle is None:
            n = lim["calculs_simultanes"]
            deja = "Un calcul est déjà en cours" if n == 1 else f"{n} calculs sont déjà en cours"
            return jsonify({
                "error": f"{deja} sur votre compte. Attendez qu'il se termine.",
                "code": "calcul_en_cours",
            }), 429
        g.calcul_verrou = cle

    g.calcul_debut = time.perf_counter()
    g.calcul_user = user.id
    return None


def _terminer(app, user_id: str, nature: str, debut: float, verrou: str | None) -> None:
    secondes = time.perf_counter() - debut
    with app.app_context():
        rendre_verrou(verrou)
        enregistrer(user_id, nature, secondes)


def apres_calcul(response):
    """`after_request` : arrête le chrono à la fin de la réponse, flux compris."""
    debut = g.pop("calcul_debut", None)
    if debut is None:
        return response
    user_id = g.pop("calcul_user")
    verrou = g.pop("calcul_verrou", None)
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
    rendre_verrou(g.pop("calcul_verrou", None))
