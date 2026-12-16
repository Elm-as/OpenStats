"""Projets : un projet = un jeu de données et son travail (Flux compris)."""

import io

import pytest

from app import create_app
from app.extensions import db
from tests.conftest import TestConfig


class SaasConfig(TestConfig):
    SAAS_MODE = True
    CORS_ORIGINS = "https://app.example"


@pytest.fixture
def app_saas():
    app = create_app(SaasConfig)
    with app.app_context():
        db.create_all()
        yield app
        db.session.remove()
        db.drop_all()


@pytest.fixture
def c(app_saas):
    return app_saas.test_client()


def _compte(c, email="a@ex.com"):
    corps = c.post("/api/v1/auth/register", json={"email": email, "password": "motdepasse1"}).get_json()
    return {"Authorization": f"Bearer {corps['token']}"}


def _importer(c, h, nom="d.csv"):
    return c.post("/api/v1/datasets/upload", data={"file": (io.BytesIO(b"x,y\n1,2\n3,4\n"), nom)},
                  headers=h, content_type="multipart/form-data")


FLUX = {"nodes": [{"id": "n1", "type": "dataset", "position": {"x": 0, "y": 0}, "data": {}}], "edges": []}


def test_renommer(c):
    h = _compte(c)
    ds = _importer(c, h).get_json()["dataset_id"]
    assert c.patch(f"/api/v1/datasets/{ds}", json={"name": "  Mémoire 2027 "}, headers=h).status_code == 200
    assert c.get(f"/api/v1/datasets/{ds}", headers=h).get_json()["name"] == "Mémoire 2027"
    assert c.patch(f"/api/v1/datasets/{ds}", json={"name": "   "}, headers=h).status_code == 400


def test_le_flux_est_sauvegarde_et_suit_la_copie(c):
    h = _compte(c)
    ds = _importer(c, h).get_json()["dataset_id"]
    assert c.get(f"/api/v1/datasets/{ds}/flux", headers=h).get_json()["flux"] is None
    assert c.put(f"/api/v1/datasets/{ds}/flux", json=FLUX, headers=h).status_code == 200
    assert c.get(f"/api/v1/datasets/{ds}/flux", headers=h).get_json()["flux"] == FLUX

    copie = c.post(f"/api/v1/datasets/{ds}/copy", json={}, headers=h).get_json()["dataset"]["id"]
    assert c.get(f"/api/v1/datasets/{copie}/flux", headers=h).get_json()["flux"] == FLUX
    liste = c.get("/api/v1/datasets", headers=h).get_json()["datasets"]
    assert {d["id"]: d["has_flux"] for d in liste} == {ds: True, copie: True}
    assert c.put(f"/api/v1/datasets/{ds}/flux", json={"nodes": "x"}, headers=h).status_code == 400


def test_le_flux_d_un_autre_compte_est_invisible(c):
    h = _compte(c)
    ds = _importer(c, h).get_json()["dataset_id"]
    c.put(f"/api/v1/datasets/{ds}/flux", json=FLUX, headers=h)
    h2 = _compte(c, "b@ex.com")
    assert c.get(f"/api/v1/datasets/{ds}/flux", headers=h2).status_code == 404
    assert c.put(f"/api/v1/datasets/{ds}/flux", json=FLUX, headers=h2).status_code == 404
    assert c.patch(f"/api/v1/datasets/{ds}", json={"name": "volé"}, headers=h2).status_code == 404


def test_limite_de_projets(c, app_saas):
    app_saas.config["PROJETS_MAX_PAR_COMPTE"] = 2
    h = _compte(c)
    premier = _importer(c, h).get_json()["dataset_id"]
    assert _importer(c, h).status_code in (200, 201)
    rep = _importer(c, h)
    assert rep.status_code == 403 and rep.get_json()["code"] == "quota_projets"
    assert c.post(f"/api/v1/datasets/{premier}/copy", json={}, headers=h).status_code == 403
    # Après une suppression, on peut de nouveau créer.
    assert c.delete(f"/api/v1/datasets/{premier}", headers=h).status_code == 200
    assert _importer(c, h).status_code in (200, 201)


def test_sauvegarder_le_flux_ne_compte_pas_comme_calcul(c):
    h = _compte(c)
    ds = _importer(c, h).get_json()["dataset_id"]
    c.put(f"/api/v1/datasets/{ds}/flux", json=FLUX, headers=h).close()
    c.patch(f"/api/v1/datasets/{ds}", json={"name": "x"}, headers=h).close()
    from app.models.calcul import Calcul
    assert Calcul.query.count() == 0
