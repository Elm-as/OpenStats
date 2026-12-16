"""Paiements d'abonnement en ligne (SasPay)."""

import secrets
from datetime import datetime, timezone

from app.extensions import db


def _reference() -> str:
    return "OS-" + secrets.token_hex(6).upper()


class Paiement(db.Model):
    """Une commande de pass : créée avant d'envoyer le client chez SasPay,
    marquée payée par le webhook signé, jamais par le retour du navigateur."""

    __tablename__ = "paiements"

    id = db.Column(db.String(20), primary_key=True, default=_reference)  # notre référence, aussi sur le reçu
    user_id = db.Column(
        db.String(8), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False,
    )
    formule = db.Column(db.String(20), nullable=False)
    mois = db.Column(db.Integer, nullable=False)
    jours = db.Column(db.Integer, nullable=False)
    montant = db.Column(db.Integer, nullable=False)  # FCFA
    statut = db.Column(db.String(20), nullable=False, default="en_attente")  # en_attente, paye, echoue
    session_saspay = db.Column(db.String(120), nullable=True)
    transaction_saspay = db.Column(db.String(120), nullable=True)
    cree_le = db.Column(db.DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    paye_le = db.Column(db.DateTime(timezone=True), nullable=True)

    __table_args__ = (db.Index("ix_paiements_user", "user_id"),)

    def to_dict(self) -> dict:
        return {
            "reference": self.id,
            "formule": self.formule,
            "mois": self.mois,
            "montant": self.montant,
            "statut": self.statut,
            "cree_le": self.cree_le.isoformat() if self.cree_le else None,
            "paye_le": self.paye_le.isoformat() if self.paye_le else None,
        }
