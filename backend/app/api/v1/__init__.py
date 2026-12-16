from flask import Blueprint

api_v1_bp = Blueprint("api_v1", __name__)

# Import des routes (le simple import enregistre les endpoints sur le Blueprint).
from app.api.v1 import ingestion, cleaning, information_contract, analysis, modeling, reports, jobs, extensions, canvas, marketplace, workspaces, auth  # noqa: E402, F401

from app.core.isolation import controler_acces  # noqa: E402

# Mode SaaS : connexion obligatoire et données limitées au compte, pour toute l'API.
api_v1_bp.before_request(controler_acces)
