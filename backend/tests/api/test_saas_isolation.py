"""Isolation entre comptes en mode SaaS : A ne voit pas les données de B."""

import io

import pytest

from app import create_app
from app.extensions import db
from tests.conftest import TestConfig


class SaasConfig(TestConfig):
    SAAS_MODE = True
    CORS_ORIGINS = "https://app.example"


@pytest.fixture
def c():
    app = create_app(SaasConfig)
    with app.app_context():
        db.create_all()
        yield app.test_client()
        db.session.remove()
        db.drop_all()


def _compte(c, email):
    rep = c.post("/api/v1/auth/register", json={"email": email, "password": "motdepasse1"})
    assert rep.status_code == 201
    return {"Authorization": f"Bearer {rep.get_json()['token']}"}


def _importer(c, entetes, nom="donnees.csv"):
    csv = b"x,y,groupe\n1,2,a\n2,4,b\n3,6,a\n4,8,b\n5,10,a\n"
    rep = c.post(
        "/api/v1/datasets/upload",
        data={"file": (io.BytesIO(csv), nom)},
        headers=entetes,
        content_type="multipart/form-data",
    )
    assert rep.status_code in (200, 201), rep.get_json()
    corps = rep.get_json()
    return corps.get("id") or corps.get("dataset_id") or corps["dataset"]["id"]


@pytest.fixture
def deux_comptes(c):
    a = _compte(c, "a@ex.com")
    b = _compte(c, "b@ex.com")
    return a, b, _importer(c, b, "secret_b.csv")


def test_sans_jeton_toute_route_privee_repond_401(c):
    for url in ("/api/v1/datasets", "/api/v1/jobs", "/api/v1/workspaces", "/api/v1/extensions"):
        assert c.get(url).status_code == 401, url


def test_routes_publiques_restent_ouvertes(c):
    assert c.get("/api/v1/marketplace").status_code != 401
    assert c.post("/api/v1/auth/login", json={"email": "x@ex.com", "password": "motdepasse1"}).status_code == 401
    assert c.get("/api/v1/canvas/share/inconnu").status_code != 401


def test_a_ne_voit_pas_les_jeux_de_b_dans_la_liste(c, deux_comptes):
    a, b, id_b = deux_comptes
    ids_a = [d["id"] for d in c.get("/api/v1/datasets", headers=a).get_json()["datasets"]]
    ids_b = [d["id"] for d in c.get("/api/v1/datasets", headers=b).get_json()["datasets"]]
    assert id_b not in ids_a
    assert id_b in ids_b


def test_a_ne_peut_pas_ouvrir_le_jeu_de_b(c, deux_comptes):
    a, b, id_b = deux_comptes
    assert c.get(f"/api/v1/datasets/{id_b}", headers=b).status_code == 200
    assert c.get(f"/api/v1/datasets/{id_b}", headers=a).status_code == 404
    assert c.get(f"/api/v1/datasets/{id_b}/preview", headers=a).status_code == 404
    assert c.delete(f"/api/v1/datasets/{id_b}", headers=a).status_code == 404
    # B a toujours son jeu après la tentative de A.
    assert c.get(f"/api/v1/datasets/{id_b}", headers=b).status_code == 200


def test_a_ne_peut_pas_viser_le_jeu_de_b_par_le_corps_ou_la_requete(c, deux_comptes):
    a, _b, id_b = deux_comptes
    assert c.get(f"/api/v1/jobs?dataset_id={id_b}", headers=a).status_code == 404
    rep = c.post("/api/v1/jobs/submit", json={"dataset_id": id_b, "task_type": "descriptive"}, headers=a)
    assert rep.status_code == 404


def test_le_flux_de_a_ne_charge_pas_le_jeu_de_b(c, deux_comptes):
    a, _b, id_b = deux_comptes
    from app.api.v1.canvas.nodes.source import execute_dataset
    from flask import g
    from app.core.tokens import lire_jeton
    from app.models.user import User

    with c.application.test_request_context():
        g.current_user = db.session.get(User, lire_jeton(a["Authorization"][7:]))
        # Par identifiant, par nom, puis sans rien : jamais le jeu de B.
        for donnees in ({"file": id_b}, {"file": "secret_b"}, {}):
            res = execute_dataset(donnees)
            assert res.get("status") == "error", donnees
            assert id_b not in str(res)


def test_a_ne_voit_pas_l_espace_de_b(c, deux_comptes):
    a, b, _ = deux_comptes
    espaces_b = c.get("/api/v1/workspaces", headers=b).get_json()
    liste = espaces_b if isinstance(espaces_b, list) else espaces_b.get("workspaces", [])
    id_espace_b = liste[0]["id"]
    assert c.get(f"/api/v1/workspaces/{id_espace_b}", headers=a).status_code == 404
    assert c.delete(f"/api/v1/workspaces/{id_espace_b}", headers=a).status_code == 404


def _flux(c, entetes, dataset_id, route):
    noeuds = [
        {"id": "n1", "type": "dataset", "data": {"file": dataset_id}},
        {"id": "n2", "type": "descriptiveNumeric", "data": {}},
    ]
    aretes = [{"id": "e", "source": "n1", "target": "n2"}]
    rep = c.post(f"/api/v1/canvas/{route}", json={"nodes": noeuds, "edges": aretes}, headers=entetes)
    return rep.get_data(as_text=True)


@pytest.mark.parametrize("route", ["run_pipeline", "stream_pipeline"])
def test_le_flux_de_b_lit_bien_son_propre_jeu(c, deux_comptes, route):
    """Les blocs tournent dans d'autres fils : ils doivent garder l'utilisateur."""
    a, b, id_b = deux_comptes
    texte_b = _flux(c, b, id_b, route)
    assert "Aucun dataset disponible" not in texte_b
    # A, lui, ne peut toujours pas viser le jeu de B.
    texte_a = _flux(c, a, id_b, route)
    assert "secret_b" not in texte_a
