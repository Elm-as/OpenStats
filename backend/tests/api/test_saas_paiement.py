"""Paiement des passes par SasPay : seul le webhook signé accorde un pass."""

import hashlib
import hmac
import json
import time

import pytest

from app import create_app
from app.core.formules import formule_de
from app.extensions import db
from tests.conftest import TestConfig

SECRET = "whsec_test"


class SaasConfig(TestConfig):
    SAAS_MODE = True
    CORS_ORIGINS = "https://app.example"
    SASPAY_SECRET_KEY = "sk_test_x"
    SASPAY_WEBHOOK_SECRET = SECRET
    APP_URL = "https://app.example"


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


class _FauxSasPay:
    """Remplace l'appel HTTP à SasPay et garde la dernière demande."""

    def __init__(self, ok=True):
        self.ok, self.demande = ok, None

    def __call__(self, url, headers=None, json=None, timeout=None):
        self.demande = {"url": url, "headers": headers, "json": json}
        test = self

        class Rep:
            ok = test.ok
            status_code = 201 if test.ok else 500
            text = "erreur"

            @staticmethod
            def json():
                return {"id": "cs_123", "checkout_url": "https://pay.saspay.me/cs_123", "status": "open"}
        return Rep()


@pytest.fixture
def saspay(monkeypatch):
    faux = _FauxSasPay()
    monkeypatch.setattr("app.services.saspay.requests.post", faux)
    return faux


def _compte(c, email="a@ex.com"):
    corps = c.post("/api/v1/auth/register", json={"email": email, "password": "motdepasse1"}).get_json()
    return {"Authorization": f"Bearer {corps['token']}"}, corps["user"]["id"]


def _webhook(c, evenement, secret=SECRET, decalage=0):
    corps = json.dumps(evenement).encode()
    ts = str(int(time.time()) + decalage)
    sig = hmac.new(secret.encode(), ts.encode() + b"." + corps, hashlib.sha256).hexdigest()
    return c.post("/api/v1/abonnement/webhook/saspay", data=corps, content_type="application/json",
                  headers={"X-Webhook-Signature": sig, "X-Webhook-Timestamp": ts})


def _succes(ref, montant="2500.00"):
    return {"event": "transaction.success",
            "data": {"id": "tx_1", "reference": "SP-1", "status": "success", "amount": montant,
                     "currency": "XOF", "metadata": {"commande": ref}}}


def test_creer_un_paiement_renvoie_la_page_saspay(c, saspay):
    h, _ = _compte(c)
    rep = c.post("/api/v1/abonnement/paiement", json={"formule": "etudiant", "mois": 3}, headers=h)
    assert rep.status_code == 201
    assert rep.get_json()["url"] == "https://pay.saspay.me/cs_123"
    envoye = saspay.demande["json"]
    assert envoye["amount"] == "6000.00" and envoye["currency"] == "XOF"
    assert envoye["metadata"]["commande"] == rep.get_json()["reference"]
    assert envoye["return_url"].startswith("https://app.example/settings?paiement=")
    assert saspay.demande["headers"]["Authorization"] == "Bearer sk_test_x"


def test_pass_inconnu_refuse(c, saspay):
    h, _ = _compte(c)
    assert c.post("/api/v1/abonnement/paiement", json={"formule": "pro", "mois": 2}, headers=h).status_code == 400
    assert c.post("/api/v1/abonnement/paiement", json={"formule": "decouverte", "mois": 1}, headers=h).status_code == 400


def test_webhook_signe_accorde_le_pass_une_seule_fois(c, saspay):
    h, uid = _compte(c)
    ref = c.post("/api/v1/abonnement/paiement", json={"formule": "etudiant", "mois": 1}, headers=h).get_json()["reference"]
    assert formule_de(uid) == "decouverte"
    assert c.get(f"/api/v1/abonnement/paiements/{ref}", headers=h).get_json()["statut"] == "en_attente"

    assert _webhook(c, _succes(ref)).status_code == 200
    assert formule_de(uid) == "etudiant"
    assert c.get(f"/api/v1/abonnement/paiements/{ref}", headers=h).get_json()["statut"] == "paye"

    # SasPay renvoie la même notification : aucun jour de plus.
    from app.models.abonnement import Abonnement
    assert _webhook(c, _succes(ref)).get_json().get("deja_traite") is True
    assert Abonnement.query.filter_by(user_id=uid).count() == 1


def test_webhook_refuse_sans_signature_valide(c, saspay):
    h, uid = _compte(c)
    ref = c.post("/api/v1/abonnement/paiement", json={"formule": "pro", "mois": 1}, headers=h).get_json()["reference"]
    assert _webhook(c, _succes(ref, "6000.00"), secret="mauvais").status_code == 401
    assert _webhook(c, _succes(ref, "6000.00"), decalage=-600).status_code == 401  # trop vieux : rejeu
    sans = c.post("/api/v1/abonnement/webhook/saspay", json=_succes(ref, "6000.00"))
    assert sans.status_code == 401
    assert formule_de(uid) == "decouverte"


def test_webhook_refuse_un_montant_trop_faible_ou_une_commande_inconnue(c, saspay):
    h, uid = _compte(c)
    ref = c.post("/api/v1/abonnement/paiement", json={"formule": "pro", "mois": 12}, headers=h).get_json()["reference"]
    assert _webhook(c, _succes(ref, "6000.00")).status_code == 422
    assert _webhook(c, _succes("OS-INCONNU")).status_code == 422
    assert formule_de(uid) == "decouverte"


def test_autres_evenements_acquittes_sans_effet(c, saspay):
    h, uid = _compte(c)
    ref = c.post("/api/v1/abonnement/paiement", json={"formule": "etudiant", "mois": 1}, headers=h).get_json()["reference"]
    ev = _succes(ref)
    ev["event"] = "transaction.failed"
    assert _webhook(c, ev).status_code == 200
    assert formule_de(uid) == "decouverte"


def test_saspay_indisponible(c, monkeypatch):
    monkeypatch.setattr("app.services.saspay.requests.post", _FauxSasPay(ok=False))
    h, _ = _compte(c)
    rep = c.post("/api/v1/abonnement/paiement", json={"formule": "etudiant", "mois": 1}, headers=h)
    assert rep.status_code == 503 and rep.get_json()["code"] == "paiement_indisponible"
    # Une commande échouée n'apparaît pas dans les reçus.
    assert c.get("/api/v1/abonnement/paiements", headers=h).get_json()["paiements"] == []


def test_un_compte_ne_voit_pas_les_paiements_d_un_autre(c, saspay):
    h, _ = _compte(c)
    ref = c.post("/api/v1/abonnement/paiement", json={"formule": "etudiant", "mois": 1}, headers=h).get_json()["reference"]
    h2, _ = _compte(c, "b@ex.com")
    assert c.get(f"/api/v1/abonnement/paiements/{ref}", headers=h2).status_code == 404
    assert c.get("/api/v1/abonnement/paiements", headers=h2).get_json()["paiements"] == []


def test_offres(c):
    h, _ = _compte(c)
    d = c.get("/api/v1/abonnement/offres", headers=h).get_json()
    assert {"formule": "pro", "nom": "Pro", "mois": 12, "prix": 50000, "jours": 365, "prix_par_mois": 4167} in d["passes"]
    assert d["paiement_ouvert"] is True


def test_recu_pdf_seulement_pour_un_paiement_confirme(c, saspay):
    h, _ = _compte(c)
    ref = c.post("/api/v1/abonnement/paiement", json={"formule": "etudiant", "mois": 3}, headers=h).get_json()["reference"]
    assert c.get(f"/api/v1/abonnement/paiements/{ref}/recu.pdf", headers=h).status_code == 404
    _webhook(c, _succes(ref, "6000.00"))
    rep = c.get(f"/api/v1/abonnement/paiements/{ref}/recu.pdf", headers=h)
    assert rep.status_code == 200 and rep.mimetype == "application/pdf"
    assert rep.data.startswith(b"%PDF")
    h2, _ = _compte(c, "b@ex.com")
    assert c.get(f"/api/v1/abonnement/paiements/{ref}/recu.pdf", headers=h2).status_code == 404
