import os
from dotenv import load_dotenv

load_dotenv()

_BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_REPO_DIR = os.path.dirname(_BASE_DIR)


class Config:
    _secret = os.getenv("SECRET_KEY")
    _is_local_dev = os.getenv("LOCAL_DEV_MODE", "false").lower() == "true"
    if not _secret:
        if _is_local_dev:
            _secret = os.urandom(32).hex()
        else:
            raise RuntimeError("SECRET_KEY must be set in production (non LOCAL_DEV_MODE)")
    SECRET_KEY = _secret
    LOCAL_DEV_MODE = _is_local_dev
    UPLOAD_FOLDER = os.path.abspath(os.getenv("UPLOAD_FOLDER", os.path.join(_BASE_DIR, "uploads")))
    MAX_CONTENT_LENGTH = int(os.getenv("MAX_UPLOAD_MB", "200")) * 1024 * 1024  # 200 MB par défaut en local
    ALLOWED_EXTENSIONS = {"csv", "xlsx", "xls", "json", "jsonl", "parquet"}
    FRONTEND_DIST_DIR = os.path.abspath(os.getenv(
        "FRONTEND_DIST_DIR",
        os.path.join(_REPO_DIR, "frontend", "dist"),
    ))

    _db_url = os.getenv(
        "DATABASE_URL",
        f"sqlite:///{os.path.join(_BASE_DIR, 'data', 'openstats.db')}",
    )
    if _db_url.startswith("postgres://"):
        _db_url = _db_url.replace("postgres://", "postgresql://", 1)
    # SQLAlchemy 2.1 choisit psycopg 3 par défaut ; le projet installe psycopg2.
    if _db_url.startswith("postgresql://"):
        _db_url = _db_url.replace("postgresql://", "postgresql+psycopg2://", 1)
        
    SQLALCHEMY_DATABASE_URI = _db_url
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    # Redis / Celery
    _redis_default = os.getenv("REDIS_URL", "redis://localhost:6379/0")
    CELERY_BROKER_URL = os.getenv("CELERY_BROKER_URL") or _redis_default
    CELERY_RESULT_BACKEND = os.getenv("CELERY_RESULT_BACKEND") or _redis_default
    RATELIMIT_STORAGE_URI = os.getenv("RATELIMIT_STORAGE_URI", "memory://")

    # Datasets storage
    DATA_DIR = os.path.abspath(os.getenv("DATA_DIR", os.path.join(_BASE_DIR, "data")))

    # Reports output
    REPORTS_DIR = os.path.abspath(os.getenv("REPORTS_DIR", os.path.join(_BASE_DIR, "reports")))
    
    CORS_ORIGINS = os.getenv("CORS_ORIGINS", "*")

    # SaaS : true pour le service en ligne multi-clients, false pour le desktop.
    # En ligne : pas d'identifiant X-Client-Id, pas de scripts Python libres,
    # CORS limité à des domaines explicites.
    SAAS_MODE = os.getenv("SAAS_MODE", "false").lower() == "true"
    # Espace disque par compte en ligne (fichiers d'origine et versions).
    STOCKAGE_MAX_MO_PAR_COMPTE = int(os.getenv("STOCKAGE_MAX_MO_PAR_COMPTE", "500"))
    # Les limites viennent de la formule du compte (app/core/formules.py).
    # Une valeur non nulle ici les remplace pour tous les comptes (essai, incident).
    CALCUL_MAX_MINUTES_PAR_MOIS = int(os.getenv("CALCUL_MAX_MINUTES_PAR_MOIS", "0"))
    PROJETS_MAX_PAR_COMPTE = int(os.getenv("PROJETS_MAX_PAR_COMPTE", "0"))

    # Paiement des abonnements en ligne (SasPay, francs CFA). Sans clé, le
    # bouton de paiement répond que le paiement n'est pas encore ouvert.
    SASPAY_API_URL = os.getenv("SASPAY_API_URL", "https://api.saspay.me/api/v1")
    SASPAY_SECRET_KEY = os.getenv("SASPAY_SECRET_KEY", "")
    SASPAY_WEBHOOK_SECRET = os.getenv("SASPAY_WEBHOOK_SECRET", "")
    # Adresse publique de l'application, pour le retour après paiement.
    APP_URL = os.getenv("APP_URL", "http://localhost:5173")
    JWT_DUREE_HEURES = int(os.getenv("JWT_DUREE_HEURES", "168"))  # 7 jours

    # E-mails (codes de connexion). Sans SMTP_HOST, les e-mails vont dans les logs.
    SMTP_HOST = os.getenv("SMTP_HOST", "")
    SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
    SMTP_USER = os.getenv("SMTP_USER", "")
    SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")
    SMTP_FROM = os.getenv("SMTP_FROM", "")

