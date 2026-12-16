from flask import Blueprint

api_v1_bp = Blueprint("api_v1", __name__)

# Import des routes (le simple import enregistre les endpoints sur le Blueprint).
from app.api.v1 import ingestion, cleaning, information_contract, analysis, modeling, reports, jobs, extensions, canvas, marketplace, workspaces, auth, abonnement  # noqa: E402, F401

from app.core.isolation import controler_acces  # noqa: E402

# Mode SaaS : connexion obligatoire et données limitées au compte, pour toute l'API.
api_v1_bp.before_request(controler_acces)

from app.core.calcul import apres_calcul, avant_calcul, fin_de_requete  # noqa: E402

# Mode SaaS : minutes de calcul comptées par compte, un calcul lourd à la fois.
api_v1_bp.before_request(avant_calcul)
api_v1_bp.after_request(apres_calcul)
api_v1_bp.teardown_request(fin_de_requete)

from app.tasks.differe import differer  # noqa: E402

# Mode SaaS avec Celery : les calculs lourds partent dans un worker.
api_v1_bp.before_request(differer)
