"""Compteur de calcul par compte en mode SaaS."""

import io

import pytest

from app import create_app
from app.core import calcul
from app.extensions import db
from tests.conftest import TestConfig


class SaasConfig(TestConfig):
    SAAS_MODE = True
    CORS_ORIGINS = "https://app.example"


@pytest.fixture
def app_saas(monkeypatch):
    monkeypatch.setattr(calcul, "_redis", lambda: None)
    calcul._verrous_locaux.clear()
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
    return {"Authorization": f"Bearer {corps['token']}"}, corps["user"]["id"]


def _importer(c, h):
    csv = b"x,y,g\n" + b"".join(f"{i},{i * 2 + (i % 3)},{'ab'[i % 2]}\n".encode() for i in range(60))
    rep = c.post("/api/v1/datasets/upload", data={"file": (io.BytesIO(csv), "d.csv")}, headers=h,
                 content_type="multipart/form-data")
    return rep.get_json()["dataset_id"]


def _calculs(user_id):
    from app.models.calcul import Calcul
    return Calcul.query.filter_by(user_id=user_id).all()


def test_un_calcul_est_compte_pas_un_import(c):
    h, uid = _compte(c)
    ds = _importer(c, h)
    assert _calculs(uid) == []  # l'import n'est pas un calcul

    rep = c.post(f"/api/v1/datasets/{ds}/analysis", json={"type": "descriptive"}, headers=h)
    rep.close()
    lignes = _calculs(uid)
    assert len(lignes) == 1
    assert lignes[0].nature == "run_analysis"
    assert lignes[0].secondes >= 0
    espace = c.get("/api/v1/auth/me/espace", headers=h).get_json()
    assert "calcul_minutes_mois" in espace


def test_un_seul_calcul_lourd_a_la_fois(c):
    h, uid = _compte(c)
    ds = _importer(c, h)
    cle = calcul.prendre_verrou(uid)  # un calcul lourd est déjà en cours
    assert cle
    rep = c.post(f"/api/v1/datasets/{ds}/model/train", json={"target": "y"}, headers=h)
    assert rep.status_code == 429
    assert rep.get_json()["code"] == "calcul_en_cours"
    # Un petit calcul passe quand même.
    assert c.post(f"/api/v1/datasets/{ds}/analysis", json={"type": "descriptive"}, headers=h).status_code != 429
    calcul.rendre_verrou(cle)


def test_le_verrou_est_rendu_apres_le_calcul(c):
    h, uid = _compte(c)
    ds = _importer(c, h)
    c.post(f"/api/v1/datasets/{ds}/model/train", json={"target": "y"}, headers=h).close()
    cle = calcul.prendre_verrou(uid)  # libre à nouveau
    assert cle
    calcul.rendre_verrou(cle)


def test_limite_mensuelle(c, app_saas):
    h, uid = _compte(c)
    ds = _importer(c, h)
    calcul.enregistrer(uid, "run_analysis", 61.0)
    app_saas.config["CALCUL_MAX_MINUTES_PAR_MOIS"] = 1
    rep = c.post(f"/api/v1/datasets/{ds}/analysis", json={"type": "descriptive"}, headers=h)
    assert rep.status_code == 403
    assert rep.get_json()["code"] == "quota_calcul"
    # Un autre compte n'est pas touché.
    h2, _ = _compte(c, "b@ex.com")
    ds2 = _importer(c, h2)
    assert c.post(f"/api/v1/datasets/{ds2}/analysis", json={"type": "descriptive"}, headers=h2).status_code != 403


def test_bureau_ne_compte_rien():
    app = create_app(TestConfig)
    with app.app_context():
        db.create_all()
        c = app.test_client()
        from app.models.calcul import Calcul
        c.post("/api/v1/datasets/inconnu/analysis", json={"type": "descriptive"}).close()
        assert Calcul.query.count() == 0
        db.session.remove()  # sinon PostgreSQL attend la fin de la lecture pour supprimer les tables
        db.drop_all()
