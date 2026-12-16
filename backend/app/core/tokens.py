"""Jetons d'accès JWT pour le mode SaaS."""

from datetime import datetime, timedelta, timezone

import jwt
from flask import current_app

ALGORITHME = "HS256"


def creer_jeton(user_id: str) -> str:
    maintenant = datetime.now(timezone.utc)
    duree = timedelta(hours=current_app.config.get("JWT_DUREE_HEURES", 168))
    charge = {"sub": user_id, "iat": maintenant, "exp": maintenant + duree, "type": "access"}
    return jwt.encode(charge, current_app.config["SECRET_KEY"], algorithm=ALGORITHME)


def lire_jeton(jeton: str) -> str | None:
    """Retourne l'identifiant de l'utilisateur, ou None si le jeton est invalide ou expiré."""
    try:
        charge = jwt.decode(jeton, current_app.config["SECRET_KEY"], algorithms=[ALGORITHME])
    except jwt.PyJWTError:
        return None
    if charge.get("type") != "access":
        return None
    sub = charge.get("sub")
    return sub if isinstance(sub, str) else None
