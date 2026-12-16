"""Requêtes différées (mode SaaS + Celery), worker simulé dans le même processus."""

import io

import pytest

from app import create_app
from app.core import calcul
from app.extensions import db
from app.tasks import differe, worker
from tests.conftest import TestConfig


class SaasConfig(TestConfig):
    SAAS_MODE = True
    CORS_ORIGINS = "https://app.example"


@pytest.fixture
def c(monkeypatch):
    monkeypatch.setattr(calcul, "_redis", lambda: None)
    calcul._verrous_locaux.clear()
    monkeypatch.setattr(differe, "_differe_actif", lambda: True)
    envoyes = []

    class _Faux:
        @staticmethod
        def delay(job_id):
            envoyes.append(job_id)
            return type("R", (), {"id": f"celery-{job_id}"})()

    monkeypatch.setattr(worker, "executer_requete", _Faux)
    app = create_app(SaasConfig)
    with app.app_context():
        db.create_all()
        client = app.test_client()
        client.envoyes = envoyes
        yield client
        db.session.remove()
        db.drop_all()


def _compte(c, email):
    corps = c.post("/api/v1/auth/register", json={"email": email, "password": "motdepasse1"}).get_json()
    return {"Authorization": f"Bearer {corps['token']}"}, corps["user"]["id"]


def _importer(c, h):
    csv = b"x,y,z\n" + b"".join(f"{i},{i * 2 + (i % 5)},{i % 7}\n".encode() for i in range(80))
    rep = c.post("/api/v1/datasets/upload", data={"file": (io.BytesIO(csv), "d.csv")}, headers=h,
                 content_type="multipart/form-data")
    return rep.get_json()["dataset_id"]


def test_entrainement_differe_de_bout_en_bout(c):
    h, uid = _compte(c, "a@ex.com")
    ds = _importer(c, h)

    rep = c.post(f"/api/v1/datasets/{ds}/model/train",
                 json={"target_column": "y", "test_size": 0.2, "models": ["linear_regression"]}, headers=h)
    assert rep.status_code == 202
    corps = rep.get_json()
    assert corps["differe"] is True
    assert c.envoyes == [corps["job_id"]]

    # Pendant le calcul, le compte reste verrouillé : un 2e calcul lourd attend.
    assert c.post(f"/api/v1/datasets/{ds}/auto-pipeline/execute", json={}, headers=h).status_code == 429

    differe.executer(corps["job_id"])  # ce que fait le worker

    tache = c.get(f"/api/v1/jobs/{corps['job_id']}", headers=h).get_json()
    assert tache["status"] == "completed"
    assert tache["resultat_statut"] == 200
    assert "best_model_key" in tache["resultat"]

    from app.models.calcul import Calcul
    assert [k.nature for k in Calcul.query.filter_by(user_id=uid)] == ["train_models"]
    cle = calcul.prendre_verrou(uid)  # le worker a rendu le verrou
    assert cle
    calcul.rendre_verrou(cle)


def test_un_autre_compte_ne_voit_pas_la_tache(c):
    h, _ = _compte(c, "a@ex.com")
    h2, _ = _compte(c, "b@ex.com")
    ds = _importer(c, h)
    job = c.post(f"/api/v1/datasets/{ds}/model/train",
                 json={"target_column": "y", "test_size": 0.2}, headers=h).get_json()["job_id"]
    assert c.get(f"/api/v1/jobs/{job}", headers=h2).status_code == 404


def test_erreur_du_calcul_rendue_proprement(c):
    h, uid = _compte(c, "a@ex.com")
    ds = _importer(c, h)
    job = c.post(f"/api/v1/datasets/{ds}/model/train", json={"test_size": 0.2}, headers=h).get_json()["job_id"]
    differe.executer(job)
    tache = c.get(f"/api/v1/jobs/{job}", headers=h).get_json()
    assert tache["status"] == "failed"
    assert tache["resultat_statut"] >= 400
    cle = calcul.prendre_verrou(uid)
    assert cle
    calcul.rendre_verrou(cle)


def test_worker_absent_repond_503_et_libere(c, monkeypatch):
    class _Panne:
        @staticmethod
        def delay(job_id):
            raise ConnectionError("redis absent")

    monkeypatch.setattr(worker, "executer_requete", _Panne)
    h, uid = _compte(c, "a@ex.com")
    ds = _importer(c, h)
    rep = c.post(f"/api/v1/datasets/{ds}/model/train", json={"target_column": "y", "test_size": 0.2}, headers=h)
    assert rep.status_code == 503
    cle = calcul.prendre_verrou(uid)
    assert cle
    calcul.rendre_verrou(cle)
