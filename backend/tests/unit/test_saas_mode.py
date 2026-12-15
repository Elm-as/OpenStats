"""Réglage SAAS_MODE : séparation desktop / en ligne."""

import pandas as pd
import pytest

from app import create_app
from app.config import Config
from app.core.sandbox import run_sandboxed_transform


def _config(**overrides):
    return type("SaasConfig", (Config,), {"TESTING": True, **overrides})


def test_desktop_par_defaut():
    assert Config.SAAS_MODE is False


def test_saas_refuse_cors_ouvert():
    with pytest.raises(RuntimeError, match="CORS_ORIGINS"):
        create_app(_config(SAAS_MODE=True, LOCAL_DEV_MODE=False, CORS_ORIGINS="*"))


def test_saas_refuse_local_dev():
    with pytest.raises(RuntimeError, match="LOCAL_DEV_MODE"):
        create_app(_config(SAAS_MODE=True, LOCAL_DEV_MODE=True, CORS_ORIGINS="https://app.example"))


def test_saas_coupe_scripts_python():
    app = create_app(_config(SAAS_MODE=True, LOCAL_DEV_MODE=False, CORS_ORIGINS="https://app.example"))
    with app.app_context():
        with pytest.raises(ValueError, match="desktop"):
            run_sandboxed_transform("df = df", pd.DataFrame({"a": [1]}))


def test_saas_refuse_x_client_id():
    app = create_app(_config(SAAS_MODE=True, LOCAL_DEV_MODE=False, CORS_ORIGINS="https://app.example"))
    client = app.test_client()
    rep = client.get("/api/v1/datasets", headers={"X-Client-Id": "abc123"})
    assert rep.status_code == 401
