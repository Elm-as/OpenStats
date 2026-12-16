"""Codes de connexion à usage unique envoyés par e-mail (mode SaaS)."""

from datetime import datetime, timezone

from app.extensions import db
from app.models.base import generate_uuid


class LoginCode(db.Model):
    __tablename__ = "login_codes"

    id = db.Column(db.String(8), primary_key=True, default=generate_uuid)
    email = db.Column(db.String(255), nullable=False, index=True)
    code_hash = db.Column(db.String(64), nullable=False)
    expires_at = db.Column(db.DateTime(timezone=True), nullable=False)
    attempts = db.Column(db.Integer, nullable=False, default=0)
    used = db.Column(db.Boolean, nullable=False, default=False)
    created_at = db.Column(
        db.DateTime(timezone=True), nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )
