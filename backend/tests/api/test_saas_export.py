"""Export de toutes ses données : une archive ZIP lisible sans OpenStats."""

import io
import json
import zipfile

import pytest

from app import create_app
from app.core.formules import accorder
from app.extensions import db
from tests.conftest import TestConfig


class SaasConfig(TestConfig):
    SAAS_MODE = True
    CORS_ORIGINS = "https://app.example"


@pytest.fixture
def app_saas(tmp_path):
    class Conf(SaasConfig):
        DATA_DIR = str(tmp_path)
    app = create_app(Conf)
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


def test_export_contient_compte_projets_versions_et_flux(c):
    h, uid = _compte(c)
    ds = c.post("/api/v1/datasets/upload", data={"file": (io.BytesIO(b"x,y\n1,2\n3,4\n"), "ventes.csv")},
                headers=h, content_type="multipart/form-data").get_json()["dataset_id"]
    flux = {"nodes": [{"id": "n1", "type": "dataset", "position": {"x": 0, "y": 0}, "data": {}}], "edges": []}
    c.put(f"/api/v1/datasets/{ds}/flux", json=flux, headers=h)
    accorder(uid, "etudiant", 30)

    rep = c.get("/api/v1/auth/me/export", headers=h)
    assert rep.status_code == 200
    assert rep.mimetype == "application/zip"
    assert "attachment" in rep.headers["Content-Disposition"]
    z = zipfile.ZipFile(io.BytesIO(rep.data))
    noms = z.namelist()
    assert "LISEZ-MOI.txt" in noms
    compte = json.loads(z.read("compte.json"))
    assert compte["compte"]["email"] == "a@ex.com" and compte["formule"] == "etudiant"
    assert len(compte["abonnements"]) == 1
    projet = [n for n in noms if n.endswith("projet.json")]
    assert len(projet) == 1 and json.loads(z.read(projet[0]))["flux"] == flux
    csv = [n for n in noms if n.endswith(".csv")]
    assert csv and z.read(csv[0]).decode().splitlines()[0] == "x,y"
    assert any(n.startswith("fichiers_importes/") for n in noms)


def test_export_ne_contient_que_ses_propres_donnees(c):
    h, _ = _compte(c)
    c.post("/api/v1/datasets/upload", data={"file": (io.BytesIO(b"x,y\n1,2\n"), "secret.csv")},
           headers=h, content_type="multipart/form-data")
    h2, _ = _compte(c, "b@ex.com")
    z = zipfile.ZipFile(io.BytesIO(c.get("/api/v1/auth/me/export", headers=h2).data))
    assert not [n for n in z.namelist() if n.startswith("projets/") or n.startswith("fichiers_importes/")]
    assert json.loads(z.read("compte.json"))["compte"]["email"] == "b@ex.com"


def test_export_demande_une_connexion(c):
    assert c.get("/api/v1/auth/me/export").status_code == 401


def test_changer_son_mot_de_passe(c):
    h, _ = _compte(c)
    url = "/api/v1/auth/me/mot-de-passe"
    assert c.put(url, json={"actuel": "faux", "nouveau": "nouveaumdp1"}, headers=h).status_code == 403
    assert c.put(url, json={"actuel": "motdepasse1", "nouveau": "court"}, headers=h).status_code == 400
    assert c.put(url, json={"actuel": "motdepasse1", "nouveau": "nouveaumdp1"}, headers=h).status_code == 200
    assert c.post("/api/v1/auth/login", json={"email": "a@ex.com", "password": "nouveaumdp1"}).status_code == 200
    assert c.post("/api/v1/auth/login", json={"email": "a@ex.com", "password": "motdepasse1"}).status_code == 401


def test_scripts_python_libres_refuses_en_ligne(app_saas):
    """Promis dans la politique de confidentialité : aucun code utilisateur ne tourne en ligne."""
    import pandas as pd
    from app.core.sandbox import run_sandboxed_custom, run_sandboxed_transform
    df = pd.DataFrame({"x": [1, 2]})
    for appel in (lambda: run_sandboxed_transform("df = df", df),
                  lambda: run_sandboxed_custom("def analyze_custom(df, params): return {}", df)):
        with pytest.raises(ValueError, match="desktop"):
            appel()


def test_rapport_apres_analyse_auto_avec_transformations():
    """Le journal des transformations de l'analyse automatique ({"logs": [...]})
    faisait échouer le rapport (liste + dictionnaire)."""
    from app.core.report.assemble import _cleaning_lines
    bundle = {"cleaning_log": [{"action": "remove_duplicates"}],
              "transform_logs": {"logs": [{"column": "prix", "label": "Standardisation (Z-score)"}]}}
    assert _cleaning_lines(bundle) == ["remove_duplicates", "prix : Standardisation (Z-score)"]


def _rapport_html(c, h):
    ds = c.post("/api/v1/datasets/upload", data={"file": (io.BytesIO(b"x,y\n1,2\n3,4\n5,7\n"), "v.csv")},
                headers=h, content_type="multipart/form-data").get_json()["dataset_id"]
    rep = c.post(f"/api/v1/datasets/{ds}/report/professional/html", json={}, headers=h)
    assert rep.status_code == 200, rep.get_data(as_text=True)[:300]
    return rep.get_data(as_text=True)


def test_rapport_decouverte_porte_la_mention(c):
    h, _ = _compte(c)
    assert "formule Découverte" in _rapport_html(c, h)


def test_rapport_formule_payante_sans_mention(c):
    h, uid = _compte(c)
    accorder(uid, "etudiant", 30)
    assert "formule Découverte" not in _rapport_html(c, h)
