"""Temps de calcul consommé par compte (mode SaaS)."""

from datetime import datetime, timezone

from app.extensions import db


class Calcul(db.Model):
    """Un calcul terminé : qui, quoi, combien de secondes."""

    __tablename__ = "calculs"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    user_id = db.Column(
        db.String(8), db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False,
    )
    nature = db.Column(db.String(80), nullable=False)  # route ou type de tâche
    secondes = db.Column(db.Float, nullable=False)
    debut = db.Column(db.DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))

    __table_args__ = (db.Index("ix_calculs_user_debut", "user_id", "debut"),)
