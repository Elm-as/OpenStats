"""Contrôles au démarrage du service en ligne.

Une erreur de configuration en ligne ne doit pas se découvrir chez un client :
le serveur refuse de démarrer et dit quoi corriger. Rien n'est vérifié en
desktop ni pendant les tests.
"""
from __future__ import annotations

from urllib.parse import urlparse


def problemes_config_en_ligne(config) -> list[str]:
    """Liste ce qui empêche d'ouvrir le service en ligne avec cette configuration."""
    if not config.get("SAAS_MODE") or config.get("TESTING"):
        return []
    problemes: list[str] = []
    if len(str(config.get("SECRET_KEY") or "")) < 32:
        problemes.append("SECRET_KEY doit compter au moins 32 caractères (python -c \"import secrets; print(secrets.token_hex(32))\").")
    if not str(config.get("SQLALCHEMY_DATABASE_URI", "")).startswith("postgresql"):
        problemes.append("DATABASE_URL doit pointer vers PostgreSQL : SQLite ne tient pas plusieurs comptes en même temps.")
    if str(config.get("RATELIMIT_STORAGE_URI", "memory://")).startswith("memory"):
        problemes.append("RATELIMIT_STORAGE_URI doit pointer vers Redis : en mémoire, chaque processus a ses propres compteurs et les limites ne tiennent pas.")
    if config.get("SASPAY_SECRET_KEY") and not config.get("SASPAY_WEBHOOK_SECRET"):
        problemes.append("SASPAY_WEBHOOK_SECRET manque : sans lui, aucun paiement ne serait jamais confirmé.")
    url = urlparse(str(config.get("APP_URL") or ""))
    if url.scheme != "https" or url.hostname in (None, "localhost", "127.0.0.1"):
        problemes.append("APP_URL doit être l'adresse publique en https de l'application (retour après paiement).")
    return problemes


def verifier_config_en_ligne(config) -> None:
    problemes = problemes_config_en_ligne(config)
    if problemes:
        raise RuntimeError("Configuration en ligne incomplète :\n- " + "\n- ".join(problemes))


def brancher_suivi_erreurs(app) -> bool:
    """Envoie les erreurs à Sentry si SENTRY_DSN est fourni. Sans lui, ne fait rien."""
    import os
    dsn = os.getenv("SENTRY_DSN", "")
    if not dsn or app.config.get("TESTING"):
        return False
    import sentry_sdk
    from sentry_sdk.integrations.flask import FlaskIntegration

    sentry_sdk.init(
        dsn=dsn,
        integrations=[FlaskIntegration()],
        environment="en-ligne" if app.config.get("SAAS_MODE") else "desktop",
        traces_sample_rate=float(os.getenv("SENTRY_TRACES", "0")),
        # Ni e-mail, ni adresse IP, ni corps de requête (les données des clients).
        send_default_pii=False,
        max_request_body_size="never",
    )
    return True
