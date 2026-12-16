"""
Isolation des données entre comptes (mode SaaS).

Un seul contrôle, à l'entrée de l'API :
1. toute route exige un jeton valide, sauf une courte liste publique ;
2. tout identifiant de jeu de données, d'espace, de tâche ou d'extension
   présent dans la requête doit appartenir à la personne connectée.

Règle d'accès : on voit un jeu de données si on l'a importé, ou si on est
propriétaire ou membre de son espace. Hors mode SaaS (bureau), rien ne change.

Une ressource d'un autre compte renvoie 404, comme si elle n'existait pas :
on ne révèle pas son existence.
"""

from flask import current_app, g, jsonify, request
from sqlalchemy import or_

from app.extensions import db

# Routes accessibles sans compte.
ROUTES_PUBLIQUES = {
    "api_v1.register",
    "api_v1.login",
    "api_v1.request_code",
    "api_v1.verify_code",
    "api_v1.get_shared_canvas",  # lien de partage en lecture seule
    "api_v1.list_marketplace_items",
    "api_v1.get_marketplace_item",
    "api_v1.export_marketplace_item",
    "api_v1.get_extension_templates",
    "api_v1.webhook_saspay",  # signé par SasPay, vérifié dans la route
}

CLES_DATASET = ("dataset_id", "datasetId", "dataset")

# Permis sur un projet en lecture seule : le lire, l'exporter, en tirer un
# rapport, le supprimer.
PERMIS_LECTURE_SEULE = {
    "api_v1.export_dataset",
    "api_v1.generate_report",
    "api_v1.professional_report",
    "api_v1.report_preview",
}


def saas_actif() -> bool:
    return bool(current_app.config.get("SAAS_MODE", False))


def _utilisateur():
    return getattr(g, "current_user", None)


def espaces_visibles_ids(user) -> list[str]:
    from app.models.workspace import Workspace, WorkspaceMember

    possedes = [w.id for w in Workspace.query.filter_by(owner_id=user.id).all()]
    membre = [m.workspace_id for m in WorkspaceMember.query.filter_by(user_id=user.id).all()]
    return list({*possedes, *membre})


def datasets_visibles():
    """Requête des jeux de données que la personne connectée peut voir.

    Hors mode SaaS, tous les jeux (application de bureau, un seul utilisateur).
    """
    from app.models.dataset import Dataset

    query = Dataset.query
    if not saas_actif():
        return query
    user = _utilisateur()
    if user is None:
        return query.filter(db.false())
    espaces = espaces_visibles_ids(user)
    condition = Dataset.uploaded_by == user.id
    if espaces:
        condition = or_(condition, Dataset.workspace_id.in_(espaces))
    return query.filter(condition)


def peut_voir_dataset(dataset_id: str) -> bool:
    from app.models.dataset import Dataset

    if not saas_actif():
        return True
    return datasets_visibles().filter(Dataset.id == dataset_id).first() is not None


def _peut_voir_espace(user, workspace_id: str) -> bool:
    return workspace_id in espaces_visibles_ids(user)


def _identifiants_dataset() -> set[str]:
    ids: set[str] = set()
    vues = request.view_args or {}
    if vues.get("dataset_id"):
        ids.add(str(vues["dataset_id"]))
    for cle in CLES_DATASET:
        valeur = request.args.get(cle)
        if valeur:
            ids.add(valeur)
    corps = request.get_json(silent=True)
    if isinstance(corps, dict):
        for cle in CLES_DATASET:
            valeur = corps.get(cle)
            if isinstance(valeur, str) and valeur:
                ids.add(valeur)
    return ids


def _introuvable():
    return jsonify({"error": "Ressource introuvable", "code": "not_found"}), 404


def controler_acces():
    """`before_request` du blueprint API. Ne fait rien hors mode SaaS."""
    if not saas_actif() or request.method == "OPTIONS":
        return None
    if request.endpoint in ROUTES_PUBLIQUES or request.endpoint is None:
        return None

    from app.core.auth import _get_jwt_user

    user = _get_jwt_user()
    if user is None:
        return jsonify({"error": "Authentification requise", "code": "auth_required"}), 401
    g.current_user = user

    ids = _identifiants_dataset()
    for dataset_id in ids:
        if not peut_voir_dataset(dataset_id):
            return _introuvable()
    if (ids and request.method in ("POST", "PUT", "PATCH")
            and request.endpoint not in PERMIS_LECTURE_SEULE):
        from app.core.formules import projets_en_lecture_seule

        if ids & projets_en_lecture_seule(user.id):
            return jsonify({
                "error": "Ce projet est en lecture seule : votre formule actuelle en permet moins. "
                         "Vous pouvez l'ouvrir, l'exporter ou le supprimer, ou reprendre un pass pour le modifier.",
                "code": "projet_lecture_seule",
            }), 403

    vues = request.view_args or {}
    if vues.get("workspace_id") and not _peut_voir_espace(user, vues["workspace_id"]):
        return _introuvable()

    if vues.get("job_id"):
        from app.models.job import Job

        job = db.session.get(Job, vues["job_id"])
        if job is not None:
            if job.user_id:
                if job.user_id != user.id:
                    return _introuvable()
            elif not job.dataset_id or not peut_voir_dataset(job.dataset_id):
                return _introuvable()

    if vues.get("script_id"):
        from app.models.extension import UserScript

        ext = db.session.get(UserScript, vues["script_id"])
        if ext is not None and ext.user_id != user.id:
            return _introuvable()

    return None
