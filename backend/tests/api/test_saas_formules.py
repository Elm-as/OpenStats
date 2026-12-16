"""Formules en ligne : Découverte par défaut, limites selon l'abonnement en cours."""

import io
from datetime import datetime, timedelta, timezone

import pytest

from app import create_app
from app.core import calcul
from app.core.formules import accorder, formule_de, limites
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
        calcul._verrous_locaux.clear()
        yield app
        db.session.remove()
        db.drop_all()


@pytest.fixture
def c(app_saas):
    return app_saas.test_client()


def _compte(c, email="a@ex.com"):
    corps = c.post("/api/v1/auth/register", json={"email": email, "password": "motdepasse1"}).get_json()
    return {"Authorization": f"Bearer {corps['token']}"}, corps["user"]["id"]


def _importer(c, h, contenu=b"x,y\n1,2\n3,4\n5,7\n", nom="d.csv"):
    return c.post("/api/v1/datasets/upload", data={"file": (io.BytesIO(contenu), nom)},
                  headers=h, content_type="multipart/form-data")


def test_un_nouveau_compte_est_en_decouverte(c):
    h, uid = _compte(c)
    assert formule_de(uid) == "decouverte"
    f = c.get("/api/v1/auth/me/espace", headers=h).get_json()["formule"]
    assert f["cle"] == "decouverte" and f["projets_max"] == 2 and f["fin"] is None
    assert c.get("/api/v1/auth/me/espace", headers=h).get_json()["calcul_max_minutes_mois"] == 30


def test_decouverte_limite_a_deux_projets_puis_etudiant_debloque(c):
    h, uid = _compte(c)
    assert _importer(c, h).status_code == 201
    assert _importer(c, h).status_code == 201
    rep = _importer(c, h)
    assert rep.status_code == 403 and rep.get_json()["code"] == "quota_projets"
    assert "Découverte" in rep.get_json()["error"]
    accorder(uid, "etudiant", 30)
    assert _importer(c, h).status_code == 201


def test_taille_de_fichier_selon_la_formule(c):
    h, uid = _compte(c)
    gros = b"x,y\n" + b"1234567,7654321\n" * 400_000  # environ 6,4 Mo
    rep = _importer(c, h, gros)
    assert rep.status_code == 403 and rep.get_json()["code"] == "quota_fichier"
    accorder(uid, "etudiant", 30)
    assert _importer(c, h, gros).status_code == 201


def test_minutes_du_mois_selon_la_formule(c):
    h, uid = _compte(c)
    ds = _importer(c, h).get_json()["dataset_id"]
    calcul.enregistrer(uid, "run_analysis", 31 * 60)
    rep = c.post(f"/api/v1/datasets/{ds}/analysis", json={"type": "descriptive"}, headers=h)
    assert rep.status_code == 403 and rep.get_json()["code"] == "quota_calcul"
    assert "30 minutes" in rep.get_json()["error"]
    accorder(uid, "etudiant", 30)
    assert c.post(f"/api/v1/datasets/{ds}/analysis", json={"type": "descriptive"}, headers=h).status_code != 403


def test_demarche_rigoureuse_reservee_aux_formules_payantes(c):
    h, uid = _compte(c)
    ds = _importer(c, h).get_json()["dataset_id"]
    rep = c.post(f"/api/v1/datasets/{ds}/methodology", json={}, headers=h)
    assert rep.status_code == 403 and rep.get_json()["code"] == "formule_requise"
    accorder(uid, "etudiant", 30)
    rep = c.post(f"/api/v1/datasets/{ds}/methodology", json={}, headers=h)
    assert (rep.get_json() or {}).get("code") != "formule_requise"


def test_pro_lance_deux_calculs_lourds_a_la_fois(c):
    h, uid = _compte(c)
    ds = _importer(c, h).get_json()["dataset_id"]
    accorder(uid, "pro", 30)
    premier = calcul.prendre_verrou(uid, limites(uid)["calculs_simultanes"])
    assert premier
    # Une place reste libre : le serveur accepte un 2e calcul lourd.
    second = calcul.prendre_verrou(uid, 2)
    assert second and second != premier
    rep = c.post(f"/api/v1/datasets/{ds}/model/train", json={"target": "y"}, headers=h)
    assert rep.status_code == 429 and "2 calculs" in rep.get_json()["error"]
    calcul.rendre_verrou(premier)
    calcul.rendre_verrou(second)


def test_renouveler_ajoute_les_jours_a_la_suite(c):
    _, uid = _compte(c)
    a = accorder(uid, "etudiant", 30)
    b = accorder(uid, "etudiant", 30)
    fin_b = b.fin if b.fin.tzinfo else b.fin.replace(tzinfo=timezone.utc)
    assert fin_b - datetime.now(timezone.utc) > timedelta(days=59)
    assert b.debut == a.fin


def test_un_abonnement_expire_rend_la_formule_decouverte(c):
    from app.models.abonnement import Abonnement
    _, uid = _compte(c)
    passe = datetime.now(timezone.utc) - timedelta(days=1)
    db.session.add(Abonnement(user_id=uid, formule="pro", debut=passe - timedelta(days=30), fin=passe))
    db.session.commit()
    assert formule_de(uid) == "decouverte"
    accorder(uid, "etudiant", 30)
    assert formule_de(uid) == "etudiant"
    accorder(uid, "pro", 30)
    assert formule_de(uid) == "pro"  # la plus haute des formules actives


def test_reglage_serveur_remplace_la_limite(c, app_saas):
    _, uid = _compte(c)
    app_saas.config["PROJETS_MAX_PAR_COMPTE"] = 7
    assert limites(uid)["projets"] == 7


def test_commande_accorder(app_saas, c):
    _compte(c, "beta@ex.com")
    res = app_saas.test_cli_runner().invoke(args=["abonnement", "accorder", "beta@ex.com", "pro", "90"])
    assert res.exit_code == 0, res.output
    assert "pro jusqu'au" in res.output
    res = app_saas.test_cli_runner().invoke(args=["abonnement", "voir", "beta@ex.com"])
    assert "Formule en cours : pro" in res.output


def test_supprimer_le_compte_supprime_ses_abonnements(c):
    from app.models.abonnement import Abonnement
    h, uid = _compte(c)
    accorder(uid, "pro", 30)
    assert c.delete("/api/v1/auth/me", json={"password": "motdepasse1"}, headers=h).status_code == 200
    assert Abonnement.query.filter_by(user_id=uid).count() == 0


def test_fin_de_pass_met_les_projets_en_trop_en_lecture_seule(c):
    import time
    from app.models.abonnement import Abonnement
    h, uid = _compte(c)
    accorder(uid, "etudiant", 30)
    ids = []
    for _ in range(3):
        ids.append(_importer(c, h).get_json()["dataset_id"])
        time.sleep(0.02)
    for a in Abonnement.query.filter_by(user_id=uid).all():
        a.fin = datetime.now(timezone.utc) - timedelta(days=1)
    db.session.commit()

    flux = {"nodes": [], "edges": []}
    ancien, recent = ids[0], ids[-1]
    rep = c.put(f"/api/v1/datasets/{ancien}/flux", json=flux, headers=h)
    assert rep.status_code == 403 and rep.get_json()["code"] == "projet_lecture_seule"
    assert c.put(f"/api/v1/datasets/{recent}/flux", json=flux, headers=h).status_code == 200
    assert c.get(f"/api/v1/datasets/{ancien}", headers=h).status_code == 200
    assert c.post(f"/api/v1/datasets/{ancien}/export/json", json={}, headers=h).status_code == 200
    assert c.delete(f"/api/v1/datasets/{ancien}", headers=h).status_code in (200, 204)


def test_rappels_sept_jours_puis_un_jour_une_seule_fois(c, monkeypatch):
    from app.models.abonnement import Abonnement
    from app.services import rappels
    envoyes = []
    monkeypatch.setattr(rappels, "envoyer_email", lambda a, s, t: envoyes.append((a, s)))
    _, uid = _compte(c)
    accorder(uid, "etudiant", 30)
    fin = Abonnement.query.filter_by(user_id=uid).one().fin.replace(tzinfo=timezone.utc)

    assert rappels.envoyer_rappels(fin - timedelta(days=10)) == 0
    assert rappels.envoyer_rappels(fin - timedelta(days=6, hours=20)) == 1
    assert "7 jours" in envoyes[-1][1]
    assert rappels.envoyer_rappels(fin - timedelta(days=5)) == 0       # pas deux fois
    assert rappels.envoyer_rappels(fin - timedelta(hours=20)) == 1
    assert "demain" in envoyes[-1][1]
    assert rappels.envoyer_rappels(fin - timedelta(hours=2)) == 0
    assert envoyes[0][0] == "a@ex.com"


def test_pas_de_rappel_si_le_pass_est_deja_prolonge(c, monkeypatch):
    from app.models.abonnement import Abonnement
    from app.services import rappels
    envoyes = []
    monkeypatch.setattr(rappels, "envoyer_email", lambda a, s, t: envoyes.append(s))
    _, uid = _compte(c)
    accorder(uid, "etudiant", 30)
    fin = Abonnement.query.filter_by(user_id=uid).one().fin.replace(tzinfo=timezone.utc)
    accorder(uid, "etudiant", 30)
    assert rappels.envoyer_rappels(fin - timedelta(days=3)) == 0 and not envoyes
