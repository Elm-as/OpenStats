import os

# Définir explicitement l'environnement de test avant tout import
# Par défaut, SQLite en mémoire. Pour lancer la suite sur PostgreSQL :
# TEST_DATABASE_URL=postgresql://... pytest
_TEST_DB = os.environ.get("TEST_DATABASE_URL", "sqlite:///:memory:?cache=shared")
if _TEST_DB.startswith("postgresql://"):
    _TEST_DB = _TEST_DB.replace("postgresql://", "postgresql+psycopg2://", 1)
os.environ["DATABASE_URL"] = _TEST_DB
# Les tests ne parlent jamais à un Redis local : Celery reste en mode synchrone,
# les tests de requêtes différées simulent le worker.
os.environ["REDIS_URL"] = "redis://127.0.0.1:1/0"
os.environ["CELERY_BROKER_URL"] = "redis://127.0.0.1:1/0"
os.environ["LOCAL_DEV_MODE"] = "false"
os.environ["FLASK_ENV"] = "testing"
os.environ["SECRET_KEY"] = "test-secret-key"

import pytest
from app.config import Config


class TestConfig(Config):
    """Configuration de test totalement isolée en mémoire."""
    SQLALCHEMY_DATABASE_URI = _TEST_DB
    TESTING = True
    LOCAL_DEV_MODE = False
    SECRET_KEY = "test-secret-key"


from app import create_app
from app.extensions import db
from app.models.user import User


@pytest.fixture
def app():
    """Crée et configure une nouvelle instance de test en mémoire."""
    app_instance = create_app(TestConfig)

    with app_instance.app_context():
        from app.models.dataset import Dataset
        db.create_all()
        db.session.query(Dataset).delete()
        db.session.commit()
        yield app_instance
        db.session.remove()
        db.drop_all()


@pytest.fixture
def client(app):
    """Client HTTP de test."""
    return app.test_client()


@pytest.fixture
def runner(app):
    """Runner CLI de test."""
    return app.test_cli_runner()


@pytest.fixture
def test_user(app):
    """Utilisateur de test en mémoire."""
    user = User(
        id="testuser",
        email="test@openstats.ai",
        display_name="Test User",
        role="user",
        is_active=True,
    )
    db.session.add(user)
    db.session.commit()
    return user


if _TEST_DB.startswith("postgresql"):
    import sqlalchemy as _sa

    _moteur_pg = _sa.create_engine(_TEST_DB)

    @pytest.fixture(autouse=True)
    def _schema_postgres_vierge():
        """Sur PostgreSQL, chaque test part d'un schéma vide, comme en mémoire."""
        with _moteur_pg.begin() as conn:
            conn.execute(_sa.text("DROP SCHEMA public CASCADE; CREATE SCHEMA public"))
        yield
