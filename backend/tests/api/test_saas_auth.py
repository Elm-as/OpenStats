"""Comptes du mode SaaS : inscription, mot de passe, code e-mail, JWT."""

import re

import pytest

from app import create_app
from app.extensions import db
from tests.conftest import TestConfig


class SaasConfig(TestConfig):
    SAAS_MODE = True
    CORS_ORIGINS = "https://app.example"


@pytest.fixture
def saas():
    app = create_app(SaasConfig)
    with app.app_context():
        db.create_all()
        yield app
        db.session.remove()
        db.drop_all()


@pytest.fixture
def c(saas):
    return saas.test_client()


def _inscrire(c, email="a@ex.com", mdp="motdepasse1"):
    return c.post("/api/v1/auth/register", json={"email": email, "password": mdp})


def test_inscription_donne_un_jeton_et_un_espace(c):
    rep = _inscrire(c)
    assert rep.status_code == 201
    corps = rep.get_json()
    me = c.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {corps['token']}"})
    assert me.status_code == 200
    assert me.get_json()["user"]["email"] == "a@ex.com"
    from app.models.workspace import Workspace
    assert db.session.query(Workspace).filter_by(owner_id=corps["user"]["id"]).count() == 1


def test_inscription_refuse_doublon_et_mot_de_passe_court(c):
    assert _inscrire(c).status_code == 201
    assert _inscrire(c).status_code == 409
    assert _inscrire(c, "b@ex.com", "court").status_code == 400
    assert _inscrire(c, "pas-un-email").status_code == 400


def test_connexion_mot_de_passe(c):
    _inscrire(c)
    assert c.post("/api/v1/auth/login", json={"email": "A@ex.com", "password": "motdepasse1"}).status_code == 200
    assert c.post("/api/v1/auth/login", json={"email": "a@ex.com", "password": "mauvais!!"}).status_code == 401
    assert c.post("/api/v1/auth/login", json={"email": "x@ex.com", "password": "motdepasse1"}).status_code == 401


def test_jeton_invalide_ou_x_client_id_refuses(c):
    assert c.get("/api/v1/auth/me").status_code == 401
    assert c.get("/api/v1/auth/me", headers={"Authorization": "Bearer faux"}).status_code == 401
    assert c.get("/api/v1/datasets", headers={"X-Client-Id": "abc123"}).status_code == 401


def test_code_par_email(c, monkeypatch):
    envoyes = []
    monkeypatch.setattr("app.api.v1.auth.envoyer_email", lambda dest, sujet, texte: envoyes.append(texte))
    _inscrire(c)

    # Adresse inconnue : même réponse, aucun e-mail
    assert c.post("/api/v1/auth/code/request", json={"email": "x@ex.com"}).status_code == 200
    assert envoyes == []

    assert c.post("/api/v1/auth/code/request", json={"email": "a@ex.com"}).status_code == 200
    code = re.search(r"\d{6}", envoyes[0]).group()
    faux = "000000" if code != "000000" else "111111"
    assert c.post("/api/v1/auth/code/verify", json={"email": "a@ex.com", "code": faux}).status_code == 401
    rep = c.post("/api/v1/auth/code/verify", json={"email": "a@ex.com", "code": code})
    assert rep.status_code == 200 and rep.get_json()["token"]
    # Usage unique
    assert c.post("/api/v1/auth/code/verify", json={"email": "a@ex.com", "code": code}).status_code == 401


def test_code_bloque_apres_cinq_erreurs(c, monkeypatch):
    envoyes = []
    monkeypatch.setattr("app.api.v1.auth.envoyer_email", lambda dest, sujet, texte: envoyes.append(texte))
    _inscrire(c)
    c.post("/api/v1/auth/code/request", json={"email": "a@ex.com"})
    code = re.search(r"\d{6}", envoyes[0]).group()
    faux = "000000" if code != "000000" else "111111"
    for _ in range(5):
        c.post("/api/v1/auth/code/verify", json={"email": "a@ex.com", "code": faux})
    assert c.post("/api/v1/auth/code/verify", json={"email": "a@ex.com", "code": code}).status_code == 401


def test_routes_auth_absentes_sur_desktop(client):
    assert client.post("/api/v1/auth/login", json={}).status_code == 404
