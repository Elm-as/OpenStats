"""Authentication domain logic: route guards (simplified for Open Source)."""

from functools import wraps
from flask import current_app, g, jsonify, request
from app.models.user import User

def _get_dev_user():
    """Mode open-source : utilisateur par navigateur (X-Client-Id).
    
    Chaque navigateur reçoit un ID unique stocké en localStorage côté frontend.
    Le backend lit cet ID, crée un User correspondant, et isole les datasets
    (uploaded_by, list_datasets, delete, etc.) via cet ID.

    Fallback : si pas de X-Client-Id (ancien frontend, tests), premier User existant.
    """
    from app.extensions import db

    # ── 1) Lire le X-Client-Id envoyé par le frontend ──
    client_id = "dev-admin"  # fallback
    has_client_header = False
    try:
        header_val = (request.headers.get("X-Client-Id") or "").strip().lower()
        if header_val and len(header_val) <= 8 and header_val.isalnum():
            client_id = header_val
            has_client_header = True
    except Exception:
        pass

    # ── 2) Chercher ou créer l'utilisateur ──
    try:
        user = db.session.get(User, client_id)
        if user:
            return user

        # Fallback : premier User existant uniquement si aucun X-Client-Id explicite n'est fourni.
        if not has_client_header:
            user = db.session.query(User).first()
            if user:
                return user
    except Exception as exc:
        db.session.rollback()
        try:
            db.create_all()
        except Exception:
            pass

    # ── 3) Création automatique ──
    try:
        from flask import current_app
        current_app.logger.info("Nouveau navigateur: création user_id=%s", client_id)
        user = User(  # type: ignore
            id=client_id,
            email=f"local+{client_id}@openstats.local",
            display_name=f"Local {client_id}",
            role="admin",
            is_active=True,
        )
        db.session.add(user)
        db.session.commit()
        return user
    except Exception as exc:
        db.session.rollback()
        existing = db.session.get(User, client_id)
        if existing:
            return existing
        return User(id=client_id, email="local@openstats.local", display_name="Local User", role="admin", is_active=True)


def _get_jwt_user():
    """Mode SaaS : utilisateur actif désigné par le jeton `Authorization: Bearer`."""
    from app.core.tokens import lire_jeton
    from app.extensions import db

    entete = request.headers.get("Authorization", "")
    if not entete.startswith("Bearer "):
        return None
    user_id = lire_jeton(entete[7:].strip())
    if not user_id:
        return None
    user = db.session.get(User, user_id)
    if user is None or not user.is_active:
        return None
    return user


def login_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        # Mode open-source : pas de comptes, pas de tokens.
        # On utilise un utilisateur local unique pour garder la compatibilité
        # avec les champs (uploaded_by, audits, etc.).
        if current_app.config.get("SAAS_MODE", False):
            # En ligne, X-Client-Id permettrait de se faire passer pour un autre :
            # seul un jeton JWT valide identifie l'utilisateur.
            user = getattr(g, "current_user", None) or _get_jwt_user()
            if user is None:
                return jsonify({"error": "Authentification requise", "code": "auth_required"}), 401
            g.current_user = user
            return f(*args, **kwargs)
        g.current_user = _get_dev_user()
        return f(*args, **kwargs)

    return decorated
