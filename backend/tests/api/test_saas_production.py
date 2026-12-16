"""Contrôles au démarrage du service en ligne."""
from app.core.production import problemes_config_en_ligne

BONNE = {
    "SAAS_MODE": True,
    "SECRET_KEY": "x" * 64,
    "SQLALCHEMY_DATABASE_URI": "postgresql+psycopg2://u:p@h/db",
    "RATELIMIT_STORAGE_URI": "redis://h:6379/1",
    "SASPAY_SECRET_KEY": "sk",
    "SASPAY_WEBHOOK_SECRET": "wh",
    "APP_URL": "https://app.openstats.example",
}


def test_bonne_configuration_acceptee():
    assert problemes_config_en_ligne(BONNE) == []


def test_desktop_et_tests_jamais_bloques():
    assert problemes_config_en_ligne({**BONNE, "SAAS_MODE": False, "SECRET_KEY": ""}) == []
    assert problemes_config_en_ligne({**BONNE, "TESTING": True, "SECRET_KEY": ""}) == []


def test_chaque_oubli_est_signale():
    cas = {
        "SECRET_KEY": "court",
        "SQLALCHEMY_DATABASE_URI": "sqlite:///x.db",
        "RATELIMIT_STORAGE_URI": "memory://",
        "SASPAY_WEBHOOK_SECRET": "",
        "APP_URL": "http://localhost:5173",
    }
    for cle, valeur in cas.items():
        problemes = problemes_config_en_ligne({**BONNE, cle: valeur})
        assert len(problemes) == 1, (cle, problemes)



def test_limites_par_client_et_non_par_relais():
    """Derrière l'hébergeur, l'adresse retenue est celle du client, pas celle du relais."""
    from flask import request
    from app import create_app
    from tests.api.test_saas_auth import SaasConfig

    app = create_app(SaasConfig)

    @app.route("/_ip")
    def _ip():
        return request.remote_addr

    rep = app.test_client().get("/_ip", headers={"X-Forwarded-For": "41.1.1.1"}, environ_base={"REMOTE_ADDR": "10.0.0.1"})
    assert rep.text == "41.1.1.1"
