"""
Client SasPay : création d'une page de paiement et vérification des webhooks.

Même règles que le site de vente (site/src/lib/saspay.ts) :
- montant en XOF, transmis en chaîne décimale ;
- un webhook n'est cru que si son horodatage a moins de 5 minutes et que sa
  signature HMAC-SHA256 de « horodatage.corps brut » correspond, comparée en
  temps constant.

Référence : https://docs.saspay.me/api-reference/payments/checkout-create
            https://docs.saspay.me/api-reference/webhooks
"""

from __future__ import annotations

import hashlib
import hmac
import time

import requests
from flask import current_app

FENETRE_HORODATAGE_SECONDES = 300


class PaiementIndisponible(RuntimeError):
    """Clé SasPay absente ou SasPay injoignable."""


def creer_session(*, montant_xof: int, description: str, email: str, metadonnees: dict, url_retour: str) -> dict:
    cle = current_app.config.get("SASPAY_SECRET_KEY")
    if not cle:
        raise PaiementIndisponible("SASPAY_SECRET_KEY absente")
    try:
        rep = requests.post(
            f"{current_app.config['SASPAY_API_URL'].rstrip('/')}/checkout-sessions/",
            headers={"Authorization": f"Bearer {cle}", "Content-Type": "application/json"},
            json={
                "amount": f"{montant_xof:.2f}",
                "currency": "XOF",
                "description": description,
                "customer_email": email,
                "customer_name": email.split("@")[0],
                "return_url": url_retour,
                "metadata": metadonnees,
            },
            timeout=15,
        )
    except requests.RequestException as exc:
        raise PaiementIndisponible(f"SasPay injoignable : {exc}") from exc
    if not rep.ok:
        raise PaiementIndisponible(f"SasPay a refusé la création ({rep.status_code}) : {rep.text[:300]}")
    d = rep.json()
    return {"id": d.get("id"), "url": d.get("checkout_url"), "statut": d.get("status")}


def webhook_authentique(corps_brut: bytes, signature: str | None, horodatage: str | None,
                        secret: str | None = None) -> bool:
    secret = secret if secret is not None else current_app.config.get("SASPAY_WEBHOOK_SECRET")
    if not signature or not horodatage or not secret:
        return False
    try:
        age = abs(int(time.time()) - int(horodatage))
    except ValueError:
        return False
    if age > FENETRE_HORODATAGE_SECONDES:
        return False
    attendue = hmac.new(secret.encode(), horodatage.encode() + b"." + corps_brut, hashlib.sha256).hexdigest()
    return hmac.compare_digest(attendue, signature)
