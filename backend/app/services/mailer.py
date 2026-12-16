"""Envoi d'e-mails transactionnels (codes de connexion).

Sans SMTP_HOST configuré, le message est seulement écrit dans les logs (développement).
"""

import smtplib
from email.message import EmailMessage

from flask import current_app


def envoyer_email(destinataire: str, sujet: str, texte: str) -> None:
    cfg = current_app.config
    hote = cfg.get("SMTP_HOST")
    if not hote:
        current_app.logger.info("E-mail (SMTP non configuré) à %s : %s\n%s", destinataire, sujet, texte)
        return

    msg = EmailMessage()
    msg["From"] = cfg.get("SMTP_FROM") or cfg.get("SMTP_USER")
    msg["To"] = destinataire
    msg["Subject"] = sujet
    msg.set_content(texte)

    with smtplib.SMTP(hote, cfg.get("SMTP_PORT", 587), timeout=15) as smtp:
        smtp.starttls()
        if cfg.get("SMTP_USER"):
            smtp.login(cfg["SMTP_USER"], cfg.get("SMTP_PASSWORD", ""))
        smtp.send_message(msg)
