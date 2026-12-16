"""Stockage par compte en mode SaaS : dossiers séparés, quota, suppression du compte."""

import io

import pytest

from app import create_app
from app.extensions import db
from app.services.storage_service import storage
from tests.conftest import TestConfig


class SaasConfig(TestConfig):
    SAAS_MODE = True
    CORS_ORIGINS = "https://app.example"
    STOCKAGE_MAX_MO_PAR_COMPTE = 1


@pytest.fixture
def c(tmp_path, monkeypatch):
    monkeypatch.setattr(storage, "data_dir", tmp_path)
    monkeypatch.setattr(storage, "datasets_dir", tmp_path / "datasets")
    monkeypatch.setattr(storage, "_proprietaires", {})
    app = create_app(SaasConfig)
    with app.app_context():
        db.create_all()
        yield app.test_client()
        db.session.remove()
        db.drop_all()


def _compte(c, email):
    rep = c.post("/api/v1/auth/register", json={"email": email, "password": "motdepasse1"})
    corps = rep.get_json()
    return {"Authorization": f"Bearer {corps['token']}"}, corps["user"]["id"]


def _importer(c, entetes, contenu=b"x,y\n1,2\n3,4\n5,6\n", nom="d.csv"):
    return c.post(
        "/api/v1/datasets/upload",
        data={"file": (io.BytesIO(contenu), nom)},
        headers=entetes,
        content_type="multipart/form-data",
    )


def test_chaque_compte_a_son_dossier(c, tmp_path):
    a, id_a = _compte(c, "a@ex.com")
    b, id_b = _compte(c, "b@ex.com")
    ds_a = _importer(c, a).get_json()["dataset_id"]
    ds_b = _importer(c, b).get_json()["dataset_id"]

    assert (tmp_path / "comptes" / id_a / "datasets" / ds_a / "v1.parquet").exists()
    assert (tmp_path / "comptes" / id_b / "datasets" / ds_b / "v1.parquet").exists()
    assert any((tmp_path / "comptes" / id_a / "televersements").iterdir())
    assert not (tmp_path / "comptes" / id_a / "datasets" / ds_b).exists()
    # Les analyses relisent bien les fichiers rangés par compte.
    assert c.get(f"/api/v1/datasets/{ds_a}/preview", headers=a).status_code == 200
    espace = c.get("/api/v1/auth/me/espace", headers=a).get_json()
    assert 0 < espace["utilise"] < espace["quota"]


def test_quota_refuse_l_import_de_trop(c):
    a, _ = _compte(c, "a@ex.com")
    gros = b"x,y\n" + b"".join(f"{i},{i * 2}\n".encode() for i in range(120_000))
    assert len(gros) > 1024 * 1024
    rep = _importer(c, a, gros, "gros.csv")
    assert rep.status_code == 403
    assert rep.get_json()["code"] == "quota_stockage"


def test_supprimer_le_compte_efface_base_et_fichiers(c, tmp_path):
    a, id_a = _compte(c, "a@ex.com")
    b, id_b = _compte(c, "b@ex.com")
    _importer(c, a)
    ds_b = _importer(c, b).get_json()["dataset_id"]

    assert c.delete("/api/v1/auth/me", json={"password": "mauvais"}, headers=a).status_code == 403
    assert c.delete("/api/v1/auth/me", json={"password": "motdepasse1"}, headers=a).status_code == 200

    assert not (tmp_path / "comptes" / id_a).exists()
    from app.models.dataset import Dataset
    from app.models.user import User
    assert db.session.get(User, id_a) is None
    assert Dataset.query.filter_by(uploaded_by=id_a).count() == 0
    # Le jeton de A ne sert plus ; B n'est pas touché.
    assert c.get("/api/v1/auth/me", headers=a).status_code == 401
    assert c.get(f"/api/v1/datasets/{ds_b}", headers=b).status_code == 200
    assert (tmp_path / "comptes" / id_b / "datasets" / ds_b).exists()


def test_le_bureau_garde_ses_chemins(tmp_path, monkeypatch):
    monkeypatch.setattr(storage, "data_dir", tmp_path)
    monkeypatch.setattr(storage, "datasets_dir", tmp_path / "datasets")
    app = create_app(TestConfig)
    with app.app_context():
        assert storage._racine_dataset("abcd1234") == tmp_path / "datasets" / "abcd1234"
