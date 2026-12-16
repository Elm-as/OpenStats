"""Rappels par e-mail avant la fin d'un pass : 7 jours puis 1 jour avant.

À lancer une fois par jour (`flask --app run abonnement rappels`, par cron).
Une période déjà prolongée par un pass suivant ne déclenche aucun rappel.
Chaque rappel n'est envoyé qu'une fois.
"""

from __future__ import annotations

import math

from datetime import datetime, timedelta, timezone

from flask import current_app

from app.core.formules import FORMULES, PAYANTES, _aware
from app.extensions import db
from app.services.mailer import envoyer_email

PALIERS = (7, 1)


def _texte(formule: str, fin: datetime, jours: int) -> tuple[str, str]:
    nom = FORMULES[formule]["nom"]
    quand = "demain" if jours == 1 else f"dans {jours} jours"
    date = fin.strftime("%d/%m/%Y")
    lien = (current_app.config.get("APP_URL") or "").rstrip("/")
    sujet = f"Votre pass OpenStats {nom} se termine {quand}"
    texte = (
        f"Bonjour,\n\nVotre pass {nom} se termine {quand}, le {date}.\n\n"
        "Ensuite, votre compte repasse en formule Découverte. Vos projets restent là : "
        "ceux au-delà de 2 passent en lecture seule (consultables, exportables, supprimables).\n\n"
        + (f"Pour prolonger votre pass : {lien}/abonnement\n\n" if lien else "")
        + "L'équipe OpenStats\n"
    )
    return sujet, texte


def envoyer_rappels(maintenant: datetime | None = None) -> int:
    """Envoie les rappels dus. Renvoie le nombre d'e-mails envoyés."""
    from app.models.abonnement import Abonnement
    from app.models.user import User

    maintenant = maintenant or datetime.now(timezone.utc)
    horizon = maintenant + timedelta(days=max(PALIERS))
    candidats = [a for a in Abonnement.query.filter(Abonnement.formule.in_(PAYANTES)).all()
                 if maintenant < _aware(a.fin) <= horizon]
    envoyes = 0
    for a in candidats:
        fin = _aware(a.fin)
        prolonge = any(
            _aware(b.fin) > fin
            for b in Abonnement.query.filter(Abonnement.user_id == a.user_id,
                                             Abonnement.formule.in_(PAYANTES)).all()
        )
        if prolonge:
            continue
        deja = {p for p in (a.rappels or "").split(",") if p}
        restant = fin - maintenant
        palier = next((p for p in sorted(PALIERS) if restant <= timedelta(days=p)), None)
        if palier is None or str(palier) in deja:
            continue
        user = db.session.get(User, a.user_id)
        if user is None or not user.email:
            continue
        sujet, texte = _texte(a.formule, fin, max(1, math.ceil(restant.total_seconds() / 86400)))
        envoyer_email(user.email, sujet, texte)
        deja |= {str(p) for p in PALIERS if p >= palier}  # un rappel tardif vaut les précédents
        a.rappels = ",".join(sorted(deja, key=int, reverse=True))
        envoyes += 1
    db.session.commit()
    return envoyes
