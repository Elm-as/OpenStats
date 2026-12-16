import os
import logging
import uuid
import time
import hmac
os.environ.setdefault("LOKY_MAX_CPU_COUNT", "4")
from flask import Flask, send_from_directory, request, g, jsonify
from flask.json.provider import DefaultJSONProvider
from flask_cors import CORS

from sqlalchemy import inspect, text
from werkzeug.exceptions import HTTPException

from app.api.v1.analysis.chart_serialization import sanitize_for_json
from app.config import Config
from app.extensions import db, migrate, limiter


class _SafeJSONProvider(DefaultJSONProvider):
    """Sérialise les objets scientifiques sans jamais émettre NaN/Infinity invalides en JSON."""

    def dumps(self, obj, **kwargs):
        kwargs.setdefault("allow_nan", False)
        return super().dumps(sanitize_for_json(obj), **kwargs)


def _ensure_legacy_schema_compatibility(app: Flask):
    """Met a niveau une base SQLite existante avec les colonnes/tables recentes."""
    engine = db.engine
    if engine.dialect.name != "sqlite":
        return
    try:
        db.create_all()
    except Exception as e:
        app.logger.warning("Erreur db.create_all() dans compatibilité: %s", e)

    inspector = inspect(engine)
    existing_tables = set(inspector.get_table_names())

    statements: list[str] = []

    if "datasets" in existing_tables:
        dataset_columns = {col["name"] for col in inspector.get_columns("datasets")}
        if "workspace_id" not in dataset_columns:
            statements.append("ALTER TABLE datasets ADD COLUMN workspace_id VARCHAR(8)")
        if "uploaded_by" not in dataset_columns:
            statements.append("ALTER TABLE datasets ADD COLUMN uploaded_by VARCHAR(8)")
        if "information_contract" not in dataset_columns:
            statements.append("ALTER TABLE datasets ADD COLUMN information_contract JSON")
        if "flux" not in dataset_columns:
            statements.append("ALTER TABLE datasets ADD COLUMN flux JSON")

    if "jobs" in existing_tables:
        job_columns = {col["name"] for col in inspector.get_columns("jobs")}
        if "user_id" not in job_columns:
            statements.append("ALTER TABLE jobs ADD COLUMN user_id VARCHAR(8)")
        if "resultat_statut" not in job_columns:
            statements.append("ALTER TABLE jobs ADD COLUMN resultat_statut INTEGER")
        if "resultat" not in job_columns:
            statements.append("ALTER TABLE jobs ADD COLUMN resultat JSON")

    if "users" in existing_tables:
        user_columns = {col["name"] for col in inspector.get_columns("users")}
        if "google_id" not in user_columns:
            statements.append("ALTER TABLE users ADD COLUMN google_id VARCHAR(255)")
        if "preferences" not in user_columns:
            statements.append("ALTER TABLE users ADD COLUMN preferences JSON")
        if "last_login" not in user_columns:
            statements.append("ALTER TABLE users ADD COLUMN last_login DATETIME")
        if "password_hash" not in user_columns:
            statements.append("ALTER TABLE users ADD COLUMN password_hash VARCHAR(255)")

    if statements:
        with engine.begin() as connection:
            for statement in statements:
                connection.execute(text(statement))
            app.logger.info("Schema SQLite mis a niveau automatiquement: %s", ", ".join(statements))




def _setup_logging(app: Flask):
    """Configure le logging structuré avec request_id."""
    log_level = os.getenv("LOG_LEVEL", "INFO").upper()
    logging.basicConfig(
        level=getattr(logging, log_level, logging.INFO),
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
    )
    # Réduire le bruit des libs tierces (garder werkzeug en INFO en mode local)
    if os.getenv("LOCAL_DEV_MODE", "true").lower() == "true":
        logging.getLogger("werkzeug").setLevel(logging.INFO)
    else:
        logging.getLogger("werkzeug").setLevel(logging.WARNING)
    logging.getLogger("sqlalchemy.engine").setLevel(logging.WARNING)

    @app.before_request
    def _before_request():
        g.request_id = request.headers.get("X-Request-Id", uuid.uuid4().hex[:12])
        g.request_start = time.time()

        # Protection anti-CSRF par jeton de session éphémère (communication locale sécurisée)
        expected_token = os.getenv("OPENSTATS_SESSION_TOKEN", "").strip()
        if expected_token and not app.config.get("TESTING"):
            is_public_share = (
                request.method == "GET"
                and request.path.startswith("/api/v1/canvas/share/")
            )
            if request.method == "OPTIONS" or not request.path.startswith("/api/") or is_public_share:
                return None

            auth_header = request.headers.get("Authorization", "")
            bearer = auth_header[7:].strip() if auth_header.startswith("Bearer ") else ""
            client_token = request.headers.get("X-Session-Token", "").strip() or bearer

            if not client_token or not hmac.compare_digest(client_token, expected_token):
                return jsonify({
                    "error": "Non autorisé : jeton de session éphémère manquant ou invalide.",
                    "code": "invalid_session_token",
                    "request_id": g.request_id,
                }), 401

    @app.after_request
    def _after_request(response):
        duration = int((time.time() - getattr(g, "request_start", time.time())) * 1000)
        if request.path.startswith("/api/"):
            app.logger.info(
                "request_id=%s method=%s path=%s status=%s duration_ms=%d",
                getattr(g, "request_id", "-"),
                request.method,
                request.path,
                response.status_code,
                duration,
            )
        return response


def create_app(config_class=Config):
    app = Flask(
        __name__,
        static_folder=config_class.FRONTEND_DIST_DIR,
        static_url_path="/",
    )
    app.json = _SafeJSONProvider(app)
    app.config.from_object(config_class)

    if app.config.get("LOCAL_DEV_MODE", False) and os.getenv("FLASK_ENV") == "production":
        raise RuntimeError("LOCAL_DEV_MODE=true est interdit avec FLASK_ENV=production.")

    from app.core.production import brancher_suivi_erreurs, verifier_config_en_ligne
    verifier_config_en_ligne(app.config)
    # Derrière l'hébergeur, l'adresse vue est celle du relais : sans cela, tous les
    # clients partageraient les mêmes limites (10 inscriptions par heure pour tout le site).
    relais = int(os.getenv("PROXY_RELAIS", "1" if app.config.get("SAAS_MODE") else "0"))
    if relais > 0:
        from werkzeug.middleware.proxy_fix import ProxyFix
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=relais, x_proto=relais, x_host=relais)
    brancher_suivi_erreurs(app)

    # Configuration Flask-CORS globale
    origins = app.config.get("CORS_ORIGINS", "*")
    if app.config.get("SAAS_MODE", False):
        if app.config.get("LOCAL_DEV_MODE", False):
            raise RuntimeError("SAAS_MODE=true est incompatible avec LOCAL_DEV_MODE=true.")
        if "*" in [o.strip() for o in origins.split(",")]:
            raise RuntimeError("SAAS_MODE=true exige CORS_ORIGINS avec des domaines explicites (pas *).")
    cors_origins = "*" if origins == "*" else [o.strip() for o in origins.split(",") if o.strip()]
    if isinstance(cors_origins, list) and "*" in cors_origins:
        cors_origins = "*"

    CORS(
        app,
        resources={
            r"/api/*": {"origins": cors_origins},
            r"/health": {"origins": cors_origins},
        },
        allow_headers=["Content-Type", "Authorization", "X-Client-Id", "X-Request-Id", "X-Session-Token", "Accept", "Origin", "User-Agent", "*"],
        methods=["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
        expose_headers=["Content-Disposition", "X-Request-Id"],
    )

    # Ensure directories exist
    for d in [app.config["UPLOAD_FOLDER"], app.config["DATA_DIR"], app.config["REPORTS_DIR"]]:
        os.makedirs(d, exist_ok=True)

    # Initialiser les extensions
    db.init_app(app)
    migrate.init_app(app, db)

    # Flask-Limiter : désactivé par défaut en mode local (pas d'attaques à limiter).
    # En ligne (SAAS_MODE), il est actif pour freiner les essais de mots de passe.
    limiter.enabled = bool(app.config.get("SAAS_MODE", False)) and not app.config.get("TESTING", False)
    limiter.init_app(app)

    # Logging structuré
    _setup_logging(app)

    # Importer les modèles pour SQLAlchemy / Alembic
    with app.app_context():
        from app import models  # noqa: F401

        is_sqlite = db.engine.dialect.name == "sqlite"
        if is_sqlite:
            db.create_all()
            app.logger.info("SQLite: tables créées/vérifiées via create_all()")
        else:
            # PostgreSQL : le schéma vient uniquement des migrations Alembic.
            # Un échec arrête le démarrage : compléter en silence avec
            # create_all() cacherait un schéma faux en production.
            from flask_migrate import upgrade as _migrate_upgrade
            _migrate_upgrade()
            app.logger.info("Migrations appliquées via flask db upgrade")

        _ensure_legacy_schema_compatibility(app)

        from app.services.marketplace_service import seed_marketplace
        seed_marketplace()

        # Enregistrer les exécuteurs de jobs
        from app.tasks.executors import register_all_executors
        register_all_executors()

    # Register API blueprints
    from app.api.v1 import api_v1_bp
    app.register_blueprint(api_v1_bp, url_prefix="/api/v1")

    # Toujours renvoyer du JSON sur /api/* même en cas d'exception non gérée,
    # sinon le frontend reçoit une page HTML et RTK Query plante en "PARSING_ERROR".
    @app.errorhandler(Exception)
    def _handle_unexpected_error(err):  # type: ignore[override]
        if request.path.startswith("/api/"):
            code = err.code if isinstance(err, HTTPException) else 500
            msg = err.description if isinstance(err, HTTPException) else str(err)
            if not isinstance(err, HTTPException):
                app.logger.exception("Unhandled API error on %s %s", request.method, request.path)
            res = jsonify({
                "error": msg or "Erreur interne du serveur",
                "request_id": getattr(g, "request_id", None),
            })
            req_origin = request.headers.get("Origin")
            cors_config = app.config.get("CORS_ORIGINS", "*")
            allow_origin = req_origin if req_origin else "*"
            res.headers["Access-Control-Allow-Origin"] = allow_origin
            res.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization, X-Client-Id, X-Request-Id, Accept, Origin, User-Agent, *"
            res.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, DELETE, OPTIONS, PATCH"
            res.headers["Access-Control-Expose-Headers"] = "Content-Disposition, X-Request-Id"
            return res, code
        if isinstance(err, HTTPException):
            return err
        # Pour les routes frontend, conserver le comportement standard (page HTML 500)
        raise err


    @app.route("/health")
    def health():
        """Etat du service, version, et dependances manquantes.

        Les bibliotheques chargees paresseusement peuvent manquer dans un
        binaire mal construit sans que rien ne le signale a l'execution : les
        exposer ici rend l'installation verifiable avant la premiere analyse.
        """
        from app.core.bibliotheques_optionnelles import bibliotheques_absentes
        from app.version import VERSION

        absentes = bibliotheques_absentes()
        return {
            "status": "ok" if not absentes else "degrade",
            "version": VERSION,
            "bibliotheques_absentes": absentes,
        }

    @app.route("/", defaults={"path": ""})
    @app.route("/<path:path>")
    def serve_frontend(path: str):
        dist_dir = app.config["FRONTEND_DIST_DIR"]
        if not os.path.isdir(dist_dir):
            if not path:
                return {
                    "status": "api_only",
                    "message": "Backend deploye sans frontend statique.",
                    "health": "/health",
                    "api": "/api/v1",
                }
            return {"error": "resource_not_found"}, 404

        requested = os.path.join(dist_dir, path)
        if path and os.path.exists(requested) and os.path.isfile(requested):
            return send_from_directory(dist_dir, path)

        return send_from_directory(dist_dir, "index.html")

    # Lancer le préchargement ML en arrière-plan UNE FOIS tous les blueprints importés
    # pour éviter tout interblocage du verrou d'importation Python avec le thread principal.
    if not app.config.get("TESTING") and os.getenv("OPENSTATS_PRELOAD", "1") != "0":
        from app.core.preload import start_background_preload
        start_background_preload(app.logger)

    from app.cli import abonnement_cli
    app.cli.add_command(abonnement_cli)

    return app
