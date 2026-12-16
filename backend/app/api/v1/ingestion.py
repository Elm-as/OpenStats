"""
Routes API pour l'ingestion et le profilage des données.
"""

import os
import uuid
from pathlib import Path
from flask import request, jsonify, current_app
from werkzeug.utils import secure_filename

from app.api.v1 import api_v1_bp
from app.services.dataset_service import dataset_manager
from app.core.auth import login_required
from app.core.ingestion import validate_file_magic
from flask import g
from app.models.dataset import Dataset
from app.extensions import db


def _allowed_file(filename: str) -> bool:
    return "." in filename and \
        filename.rsplit(".", 1)[1].lower() in current_app.config["ALLOWED_EXTENSIONS"]


@api_v1_bp.route("/datasets/upload", methods=["POST"])
@login_required
def upload_dataset():
    """Upload un fichier et retourne le profilage."""
    try:
        if "file" not in request.files:
            return jsonify({"error": "Aucun fichier envoyé"}), 400

        user_id = g.current_user.id

        # En ligne : taille de fichier selon la formule, puis espace total du compte.
        if current_app.config.get("SAAS_MODE", False):
            from app.core.formules import limites
            from app.services.storage_service import storage
            lim = limites(user_id)
            quota_mo = current_app.config["STOCKAGE_MAX_MO_PAR_COMPTE"]
            envoye = request.files["file"]
            envoye.seek(0, os.SEEK_END)
            taille_envoi = envoye.tell()
            envoye.seek(0)
            if taille_envoi > lim["fichier_mo"] * 1024 * 1024:
                return jsonify({
                    "error": f"Fichier trop lourd : la formule {lim['nom']} accepte des fichiers jusqu'à {lim['fichier_mo']} Mo. "
                             "Passez à une formule supérieure pour importer celui-ci.",
                    "code": "quota_fichier",
                }), 403
            if storage.taille_compte(user_id) + taille_envoi > quota_mo * 1024 * 1024:
                return jsonify({
                    "error": f"Espace plein : votre compte dispose de {quota_mo} Mo. Supprimez un jeu de données pour en importer un autre.",
                    "code": "quota_stockage",
                }), 403

        refus = _refus_quota_projets()
        if refus:
            return refus

        file = request.files["file"]
        if file.filename == "" or not _allowed_file(file.filename):
            return jsonify({"error": "Fichier invalide ou format non supporté"}), 400

        filename = secure_filename(file.filename)
        from app.services.storage_service import storage
        upload_dir = str(storage.dossier_televersements(user_id))
        unique_filename = f"{uuid.uuid4().hex[:12]}_{filename}" if filename else uuid.uuid4().hex[:12]
        filepath = os.path.join(upload_dir, unique_filename)
        file.save(filepath)

        if not validate_file_magic(filepath, current_app.config["ALLOWED_EXTENSIONS"]):
            os.remove(filepath)
            return jsonify({"error": "Type de fichier invalide : le contenu ne correspond pas à l'extension"}), 400

        try:
            name = request.form.get("name") or Path(file.filename).stem
            sheet_name = request.form.get("sheet_name")
            dataset_id = dataset_manager.ingest(filepath, name=name, uploaded_by=user_id, sheet_name=sheet_name)
            ds = dataset_manager.get(dataset_id)

            return jsonify({
                "dataset_id": dataset_id,
                "name": ds["name"],
                "profile": ds["profile"],
            }), 201
        except Exception as e:
            current_app.logger.exception("Erreur lors de l'ingestion du fichier: %s", e)
            return jsonify({"error": f"Échec de l'analyse du fichier ({type(e).__name__}): {str(e)}"}), 422
    except Exception as e:
        current_app.logger.exception("Erreur upload_dataset: %s", e)
        return jsonify({"error": str(e)}), 500


@api_v1_bp.route("/datasets/<dataset_id>/sheet", methods=["POST"])
@login_required
def switch_dataset_sheet(dataset_id: str):
    """Change la feuille active d'un fichier Excel multi-feuilles."""
    data = request.get_json() or {}
    sheet_name = data.get("sheet_name")
    if not sheet_name:
        return jsonify({"error": "Nom de feuille non spécifié (sheet_name requis)"}), 400

    try:
        user_id = g.current_user.id
        updated_ds = dataset_manager.switch_excel_sheet(dataset_id, sheet_name=sheet_name, uploaded_by=user_id)
        return jsonify(updated_ds), 200
    except KeyError as e:
        return jsonify({"error": str(e)}), 404
    except (FileNotFoundError, ValueError) as e:
        return jsonify({"error": str(e)}), 400
    except PermissionError as e:
        return jsonify({"error": str(e)}), 403
    except Exception as e:
        current_app.logger.exception("Erreur switch_dataset_sheet: %s", e)
        return jsonify({"error": str(e)}), 500


@api_v1_bp.route("/datasets", methods=["GET"])
@login_required
def list_datasets():
    """Liste tous les datasets chargés (paginé)."""
    page = request.args.get("page", 1, type=int)
    per_page = request.args.get("per_page", 20, type=int)
    return jsonify(dataset_manager.list_datasets(page=page, per_page=per_page))


@api_v1_bp.route("/datasets/<dataset_id>", methods=["DELETE"])
@login_required
def delete_dataset(dataset_id):
    """Supprime un dataset et ses fichiers associes."""
    try:
        result = dataset_manager.delete_dataset(dataset_id)
        return jsonify(result)
    except ValueError as e:
        return jsonify({"error": str(e)}), 404


@api_v1_bp.route("/datasets/<dataset_id>", methods=["GET"])
@login_required
def get_dataset(dataset_id):
    """Retourne les métadonnées d'un dataset."""
    result = dataset_manager.get(dataset_id)
    if not result:
        return jsonify({"error": "Dataset introuvable"}), 404
    return jsonify(result)


def _refus_quota_projets():
    """En ligne : refuse un nouveau projet quand le compte a atteint sa limite."""
    if not current_app.config.get("SAAS_MODE", False):
        return None
    from app.core.formules import limites
    lim = limites(g.current_user.id)
    limite = lim["projets"]
    if not limite:
        return None
    if Dataset.query.filter_by(uploaded_by=g.current_user.id).count() >= limite:
        return jsonify({
            "error": f"La formule {lim['nom']} permet {limite} projets. Supprimez-en un, ou passez à une formule supérieure.",
            "code": "quota_projets",
        }), 403
    return None


@api_v1_bp.route("/datasets/<dataset_id>", methods=["PATCH"])
@login_required
def rename_dataset(dataset_id):
    """Renomme un projet (jeu de données)."""
    nom = ((request.get_json(silent=True) or {}).get("name") or "").strip()
    if not nom or len(nom) > 255:
        return jsonify({"error": "Donnez un nom de 1 à 255 caractères."}), 400
    ds = db.session.get(Dataset, dataset_id)
    if ds is None:
        return jsonify({"error": "Projet introuvable"}), 404
    ds.name = nom
    db.session.commit()
    return jsonify({"dataset": ds.to_dict()})


@api_v1_bp.route("/datasets/<dataset_id>/flux", methods=["GET"])
@login_required
def get_flux(dataset_id):
    """Flux sauvegardé du projet (vide s'il n'y en a pas)."""
    ds = db.session.get(Dataset, dataset_id)
    if ds is None:
        return jsonify({"error": "Projet introuvable"}), 404
    return jsonify({"flux": ds.flux or None})


@api_v1_bp.route("/datasets/<dataset_id>/flux", methods=["PUT"])
@login_required
def save_flux(dataset_id):
    """Sauvegarde le graphe du Flux (blocs et liens, sans les résultats)."""
    corps = request.get_json(silent=True) or {}
    noeuds, liens = corps.get("nodes"), corps.get("edges")
    if not isinstance(noeuds, list) or not isinstance(liens, list):
        return jsonify({"error": "nodes et edges attendus"}), 400
    if len(request.get_data()) > 2 * 1024 * 1024:
        return jsonify({"error": "Flux trop volumineux"}), 413
    ds = db.session.get(Dataset, dataset_id)
    if ds is None:
        return jsonify({"error": "Projet introuvable"}), 404
    ds.flux = {"nodes": noeuds, "edges": liens}
    db.session.commit()
    return jsonify({"ok": True})


@api_v1_bp.route("/datasets/<dataset_id>/copy", methods=["POST"])
@login_required
def copy_dataset(dataset_id):
    """Crée une copie du dataset."""
    data = request.get_json() or {}
    new_name = data.get("new_name")
    refus = _refus_quota_projets()
    if refus:
        return refus
    
    try:
        new_id = dataset_manager.copy_dataset(dataset_id, new_name, user_id=g.current_user.id)
        new_ds = dataset_manager.get(new_id)
        return jsonify({
            "message": "Dataset copié avec succès",
            "dataset": new_ds
        }), 201
    except ValueError as e:
        return jsonify({"error": str(e)}), 404
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@api_v1_bp.route("/datasets/<dataset_id>/preview", methods=["GET"])
@login_required
def preview_dataset(dataset_id):
    """Aperçu des premières lignes du dataset."""
    n = request.args.get("n", 50, type=int)
    cleaned = request.args.get("cleaned", "true").lower() == "true"

    df = dataset_manager.get_df(dataset_id, cleaned=cleaned)
    if df is None:
        return jsonify({"error": "Dataset introuvable"}), 404

    limit = max(1, min(n, 250))
    return jsonify({
        "columns": df.columns.tolist(),
        "dtypes": {col: str(dtype) for col, dtype in df.dtypes.items()},
        "data": dataset_manager.build_preview_records(df, limit=limit),
        "total_rows": len(df),
    })


@api_v1_bp.route("/datasets/<dataset_id>/column-type", methods=["PUT"])
@login_required
def update_column_type(dataset_id):
    """Met à jour le type statistique d'une colonne."""
    data = request.get_json(silent=True)
    if not data or "column" not in data or "new_type" not in data:
        return jsonify({"error": "Champs 'column' et 'new_type' requis"}), 400

    try:
        result = dataset_manager.update_column_type(
            dataset_id,
            column=data["column"],
            new_type=data["new_type"],
        )
        return jsonify(result)
    except ValueError as e:
        return jsonify({"error": str(e)}), 400


# ── Historique, versions et audit ─────────────────────────────


@api_v1_bp.route("/datasets/<dataset_id>/versions", methods=["GET"])
@login_required
def get_dataset_versions(dataset_id):
    """Liste les versions d'un dataset."""
    try:
        versions = dataset_manager.get_versions(dataset_id)
        return jsonify(versions)
    except ValueError as e:
        return jsonify({"error": str(e)}), 404


@api_v1_bp.route("/datasets/<dataset_id>/versions/<int:version_number>/restore", methods=["POST"])
@login_required
def restore_dataset_version(dataset_id, version_number):
    """Restaure une version comme copie de travail."""
    try:
        result = dataset_manager.restore_version(dataset_id, version_number)
        return jsonify(result)
    except ValueError as e:
        return jsonify({"error": str(e)}), 404


@api_v1_bp.route("/datasets/<dataset_id>/history", methods=["GET"])
@login_required
def get_dataset_history(dataset_id):
    """Historique des analyses exécutées sur ce dataset."""
    limit = request.args.get("limit", 50, type=int)
    try:
        history = dataset_manager.get_history(dataset_id, limit=limit)
        return jsonify(history)
    except ValueError as e:
        return jsonify({"error": str(e)}), 404


@api_v1_bp.route("/datasets/<dataset_id>/audit", methods=["GET"])
@login_required
def get_dataset_audit(dataset_id):
    """Journal d'audit complet du dataset."""
    limit = request.args.get("limit", 100, type=int)
    try:
        trail = dataset_manager.get_audit_trail(dataset_id, limit=limit)
        return jsonify(trail)
    except ValueError as e:
        return jsonify({"error": str(e)}), 404
