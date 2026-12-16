"""Comptes du mode SaaS : inscription, connexion par mot de passe ou par code e-mail.

Ces routes n'existent qu'avec SAAS_MODE=true ; le desktop garde son utilisateur local.
"""

import hashlib
import hmac
import re
import secrets
from datetime import datetime, timedelta, timezone

from flask import current_app, g, jsonify, request
from werkzeug.security import check_password_hash, generate_password_hash

from app.api.v1 import api_v1_bp
from app.core.auth import login_required
from app.core.tokens import creer_jeton
from app.extensions import db, limiter
from app.models.login_code import LoginCode
from app.models.user import User
from app.models.workspace import Workspace
from app.services.mailer import envoyer_email

MOT_DE_PASSE_MIN = 8


def par_compte() -> str:
    """Limite par compte connecté : une salle de cours derrière une seule
    adresse IP ne doit pas partager le même compteur."""
    return f"compte:{g.current_user.id}"
CODE_DUREE_MINUTES = 10
CODE_ESSAIS_MAX = 5
_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


@api_v1_bp.before_request
def _routes_auth_saas_uniquement():
    if request.path.startswith("/api/v1/auth/") and not current_app.config.get("SAAS_MODE", False):
        return jsonify({"error": "Comptes disponibles uniquement en ligne"}), 404
    return None


def _email(data: dict) -> str:
    return str(data.get("email") or "").strip().lower()


def _hacher_code(email: str, code: str) -> str:
    cle = current_app.config["SECRET_KEY"].encode()
    return hmac.new(cle, f"{email}:{code}".encode(), hashlib.sha256).hexdigest()


def _session(user: User):
    user.update_last_login()
    db.session.commit()
    return jsonify({"token": creer_jeton(user.id), "user": user.to_dict()})


def _nouvel_id(modele) -> str:
    from app.models.base import generate_uuid
    for _ in range(10):
        candidat = generate_uuid()
        if db.session.get(modele, candidat) is None:
            return candidat
    raise RuntimeError("Impossible de générer un identifiant libre")


@api_v1_bp.route("/auth/register", methods=["POST"])
@limiter.limit("10 per hour")
def register():
    data = request.get_json(silent=True) or {}
    email = _email(data)
    mot_de_passe = str(data.get("password") or "")
    nom = str(data.get("display_name") or "").strip()[:100] or email.split("@")[0]

    if not _EMAIL_RE.match(email) or len(email) > 255:
        return jsonify({"error": "Adresse e-mail invalide"}), 400
    if len(mot_de_passe) < MOT_DE_PASSE_MIN:
        return jsonify({"error": f"Le mot de passe doit faire au moins {MOT_DE_PASSE_MIN} caractères"}), 400
    if db.session.query(User).filter_by(email=email).first():
        return jsonify({"error": "Un compte existe déjà avec cette adresse"}), 409

    user = User(
        id=_nouvel_id(User),
        email=email,
        display_name=nom,
        password_hash=generate_password_hash(mot_de_passe),
        role="analyst",
        is_active=True,
    )
    db.session.add(user)
    db.session.flush()
    db.session.add(Workspace(id=_nouvel_id(Workspace), name="Mon espace", owner_id=user.id))
    resp = _session(user)
    resp.status_code = 201
    return resp


@api_v1_bp.route("/auth/login", methods=["POST"])
@limiter.limit("10 per minute")
def login():
    data = request.get_json(silent=True) or {}
    email = _email(data)
    mot_de_passe = str(data.get("password") or "")
    user = db.session.query(User).filter_by(email=email).first() if email else None

    if user is None or not user.password_hash or not check_password_hash(user.password_hash, mot_de_passe):
        return jsonify({"error": "E-mail ou mot de passe incorrect"}), 401
    if not user.is_active:
        return jsonify({"error": "Compte désactivé"}), 403
    return _session(user)


@api_v1_bp.route("/auth/code/request", methods=["POST"])
@limiter.limit("5 per 15 minutes")
def request_code():
    """Envoie un code à 6 chiffres. Répond toujours pareil pour ne pas révéler quels e-mails existent."""
    data = request.get_json(silent=True) or {}
    email = _email(data)
    user = db.session.query(User).filter_by(email=email).first() if _EMAIL_RE.match(email) else None

    if user is not None and user.is_active:
        db.session.query(LoginCode).filter_by(email=email, used=False).update({"used": True})
        code = f"{secrets.randbelow(1_000_000):06d}"
        db.session.add(LoginCode(
            id=_nouvel_id(LoginCode),
            email=email,
            code_hash=_hacher_code(email, code),
            expires_at=datetime.now(timezone.utc) + timedelta(minutes=CODE_DUREE_MINUTES),
        ))
        db.session.commit()
        envoyer_email(
            email,
            "Votre code de connexion OpenStats",
            f"Votre code de connexion : {code}\n\n"
            f"Il est valable {CODE_DUREE_MINUTES} minutes. "
            "Si vous n'avez rien demandé, ignorez ce message.",
        )

    return jsonify({"message": "Si un compte existe pour cette adresse, un code vient d'être envoyé."})


@api_v1_bp.route("/auth/code/verify", methods=["POST"])
@limiter.limit("10 per 15 minutes")
def verify_code():
    data = request.get_json(silent=True) or {}
    email = _email(data)
    code = str(data.get("code") or "").strip()
    refus = (jsonify({"error": "Code invalide ou expiré"}), 401)

    entree = (
        db.session.query(LoginCode)
        .filter_by(email=email, used=False)
        .order_by(LoginCode.created_at.desc())
        .first()
    )
    if entree is None:
        return refus

    expire = entree.expires_at
    if expire.tzinfo is None:  # SQLite rend des dates sans fuseau
        expire = expire.replace(tzinfo=timezone.utc)
    if expire < datetime.now(timezone.utc) or entree.attempts >= CODE_ESSAIS_MAX:
        entree.used = True
        db.session.commit()
        return refus

    if not hmac.compare_digest(entree.code_hash, _hacher_code(email, code)):
        entree.attempts += 1
        db.session.commit()
        return refus

    entree.used = True
    user = db.session.query(User).filter_by(email=email).first()
    if user is None or not user.is_active:
        db.session.commit()
        return refus
    return _session(user)


@api_v1_bp.route("/auth/me", methods=["GET"])
@login_required
def me():
    return jsonify({"user": g.current_user.to_dict()})


@api_v1_bp.route("/auth/me/espace", methods=["GET"])
@login_required
def espace_disque():
    """Place occupée par le compte, pour l'afficher dans les réglages."""
    from app.services.storage_service import storage
    quota = current_app.config["STOCKAGE_MAX_MO_PAR_COMPTE"] * 1024 * 1024
    from app.core.calcul import secondes_du_mois
    from app.core.formules import abonnement_en_cours, limites
    from app.models.dataset import Dataset
    uid = g.current_user.id
    lim = limites(uid)
    abo = abonnement_en_cours(uid)
    return jsonify({
        "utilise": storage.taille_compte(uid),
        "quota": quota,
        "a_mot_de_passe": bool(g.current_user.password_hash),
        "calcul_minutes_mois": round(secondes_du_mois(uid) / 60, 1),
        "calcul_max_minutes_mois": lim["minutes_mois"],
        "formule": {
            "cle": lim["formule"],
            "nom": lim["nom"],
            "fin": abo.fin.isoformat() if abo else None,
            "projets": Dataset.query.filter_by(uploaded_by=uid).count(),
            "projets_max": lim["projets"],
            "fichier_max_mo": lim["fichier_mo"],
            "calculs_simultanes": lim["calculs_simultanes"],
            "auto_complet": lim["auto_complet"],
        },
    })


@api_v1_bp.route("/auth/me/mot-de-passe", methods=["PUT"])
@login_required
@limiter.limit("10 per hour", key_func=par_compte)
def changer_mot_de_passe():
    """Change le mot de passe (ou en crée un pour un compte ouvert par code e-mail)."""
    user = g.current_user
    data = request.get_json(silent=True) or {}
    actuel = str(data.get("actuel") or "")
    nouveau = str(data.get("nouveau") or "")
    if user.password_hash and not check_password_hash(user.password_hash, actuel):
        return jsonify({"error": "Mot de passe actuel incorrect."}), 403
    if len(nouveau) < MOT_DE_PASSE_MIN:
        return jsonify({"error": f"Le nouveau mot de passe doit compter au moins {MOT_DE_PASSE_MIN} caractères."}), 400
    user.password_hash = generate_password_hash(nouveau)
    db.session.commit()
    return jsonify({"ok": True})


@api_v1_bp.route("/auth/me/export", methods=["GET"])
@login_required
@limiter.limit("5 per hour", key_func=par_compte)
def exporter_compte():
    """Toutes les données du compte dans une archive ZIP."""
    from flask import send_file
    from app.services.export_compte import construire_export
    archive = construire_export(g.current_user)
    nom = f"openstats-export-{datetime.now(timezone.utc):%Y-%m-%d}.zip"
    return send_file(archive, mimetype="application/zip", as_attachment=True, download_name=nom)


@api_v1_bp.route("/auth/me", methods=["DELETE"])
@login_required
def supprimer_compte():
    """Supprime le compte, ses données en base et tous ses fichiers.

    Confirmation : le mot de passe si le compte en a un, sinon le mot
    « SUPPRIMER » (comptes créés par code e-mail).
    """
    from app.models.dataset import Dataset
    from app.models.extension import UserScript
    from app.services.dataset_service import dataset_manager
    from app.services.storage_service import storage

    user = g.current_user
    corps = request.get_json(silent=True) or {}
    if user.password_hash:
        if not check_password_hash(user.password_hash, corps.get("password") or ""):
            return jsonify({"error": "Mot de passe incorrect"}), 403
    elif corps.get("confirmation") != "SUPPRIMER":
        return jsonify({"error": "Écrivez SUPPRIMER pour confirmer"}), 400

    # Ses jeux, et ceux rangés dans les espaces qu'il possède (qui disparaissent
    # avec lui) : on passe par delete_dataset pour effacer aussi les fichiers.
    espaces = [w.id for w in Workspace.query.filter_by(owner_id=user.id).all()]
    a_supprimer = Dataset.query.filter(
        (Dataset.uploaded_by == user.id) | (Dataset.workspace_id.in_(espaces))
    ).all()
    for ds in a_supprimer:
        dataset_manager.delete_dataset(ds.id)
    UserScript.query.filter_by(user_id=user.id).delete()
    from app.models.calcul import Calcul
    Calcul.query.filter_by(user_id=user.id).delete()
    from app.models.abonnement import Abonnement
    Abonnement.query.filter_by(user_id=user.id).delete()
    from app.models.paiement import Paiement
    Paiement.query.filter_by(user_id=user.id).delete()
    LoginCode.query.filter_by(email=user.email).delete()
    for espace in Workspace.query.filter_by(owner_id=user.id).all():
        db.session.delete(espace)
    db.session.delete(user)
    db.session.commit()
    storage.supprimer_compte(user.id)
    return jsonify({"message": "Compte supprimé"})
