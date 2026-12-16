"""Abonnements en ligne : un pass prépayé qui s'arrête seul à sa date de fin."""

from datetime import datetime, timezone

from app.extensions import db


class Abonnement(db.Model):
    """Une période payée (ou offerte) d'une formule pour un compte."""

    __tablename__ = "abonnements"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    user_id = db.Column(
        db.String(8), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False,
    )
    formule = db.Column(db.String(20), nullable=False)  # etudiant, pro
    debut = db.Column(db.DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    fin = db.Column(db.DateTime(timezone=True), nullable=False)
    # D'où vient la période : saspay, offert (bêta, geste commercial), admin.
    source = db.Column(db.String(20), nullable=False, default="admin")
    reference = db.Column(db.String(120), nullable=True)  # identifiant de paiement
    cree_le = db.Column(db.DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    # Rappels de fin déjà envoyés : "7", puis "7,1".
    rappels = db.Column(db.String(20), nullable=False, default="", server_default="")

    __table_args__ = (db.Index("ix_abonnements_user_fin", "user_id", "fin"),)

    def to_dict(self) -> dict:
        return {
            "formule": self.formule,
            "debut": self.debut.isoformat() if self.debut else None,
            "fin": self.fin.isoformat() if self.fin else None,
            "source": self.source,
        }
