"""
Formules en ligne et leurs limites (plan de lancement, décembre 2026).

La formule d'un compte est celle de son abonnement en cours ; sans
abonnement, ou une fois la date de fin passée, c'est Découverte. Les
projets restent là : seules les limites changent.

Un réglage serveur non nul (PROJETS_MAX_PAR_COMPTE, CALCUL_MAX_MINUTES_PAR_MOIS)
remplace la limite de la formule : utile pour un essai ou un incident.
"""

from __future__ import annotations

from datetime import datetime, timezone

from flask import current_app

from app.extensions import db

SANS_LIMITE = 0

FORMULES: dict[str, dict] = {
    "decouverte": {
        "nom": "Découverte",
        "projets": 2,
        "fichier_mo": 5,
        "minutes_mois": 30,
        "calculs_simultanes": 1,
        "auto_complet": False,      # Auto en Express seulement
        "mention_rapport": True,    # rapports avec mention OpenStats
    },
    "etudiant": {
        "nom": "Étudiant",
        "projets": 10,
        "fichier_mo": 50,
        "minutes_mois": 5 * 60,
        "calculs_simultanes": 1,
        "auto_complet": True,
        "mention_rapport": False,
    },
    "pro": {
        "nom": "Pro",
        "projets": SANS_LIMITE,
        "fichier_mo": 200,
        "minutes_mois": 20 * 60,
        "calculs_simultanes": 2,
        "auto_complet": True,
        "mention_rapport": False,
    },
}

PAYANTES = ("etudiant", "pro")

# Passes prépayés (plan de lancement) : (formule, mois) -> (prix en FCFA, jours).
# Le prix par mois baisse quand la durée s'allonge.
PASSES: dict[tuple[str, int], tuple[int, int]] = {
    ("etudiant", 1): (2_500, 30),
    ("etudiant", 3): (6_000, 90),
    ("etudiant", 6): (10_000, 180),
    ("pro", 1): (6_000, 30),
    ("pro", 3): (15_000, 90),
    ("pro", 12): (50_000, 365),
}


def _aware(d: datetime | None) -> datetime | None:
    if d is not None and d.tzinfo is None:
        return d.replace(tzinfo=timezone.utc)  # SQLite rend des dates sans fuseau
    return d


def abonnement_en_cours(user_id: str):
    """L'abonnement actif le plus élevé (Pro avant Étudiant), sinon None."""
    from app.models.abonnement import Abonnement

    maintenant = datetime.now(timezone.utc)
    actifs = [
        a for a in Abonnement.query.filter(Abonnement.user_id == user_id).all()
        if _aware(a.debut) <= maintenant < _aware(a.fin) and a.formule in PAYANTES
    ]
    if not actifs:
        return None
    return max(actifs, key=lambda a: (PAYANTES.index(a.formule), _aware(a.fin)))


def formule_de(user_id: str) -> str:
    a = abonnement_en_cours(user_id)
    return a.formule if a else "decouverte"


def limites(user_id: str) -> dict:
    """Limites qui s'appliquent au compte, réglages serveur compris."""
    cle = formule_de(user_id)
    lim = dict(FORMULES[cle], formule=cle)
    for nom, reglage in (("projets", "PROJETS_MAX_PAR_COMPTE"), ("minutes_mois", "CALCUL_MAX_MINUTES_PAR_MOIS")):
        force = int(current_app.config.get(reglage, 0) or 0)
        if force:
            lim[nom] = force
    return lim


def accorder(user_id: str, formule: str, jours: int, source: str = "admin", reference: str | None = None):
    """Ajoute une période. Elle commence à la fin de la période en cours de la
    même formule, pour qu'un renouvellement anticipé ne fasse perdre aucun jour."""
    from datetime import timedelta
    from app.models.abonnement import Abonnement

    if formule not in PAYANTES:
        raise ValueError(f"Formule inconnue : {formule}")
    if jours <= 0:
        raise ValueError("La durée doit être positive")
    maintenant = datetime.now(timezone.utc)
    fins = [
        _aware(a.fin) for a in Abonnement.query.filter_by(user_id=user_id, formule=formule).all()
        if _aware(a.fin) > maintenant
    ]
    debut = max(fins) if fins else maintenant
    a = Abonnement(user_id=user_id, formule=formule, debut=debut, fin=debut + timedelta(days=jours),
                   source=source, reference=reference)
    db.session.add(a)
    db.session.commit()
    return a


def projets_en_lecture_seule(user_id: str) -> set[str]:
    """Projets au-delà de la limite de la formule actuelle (après la fin d'un pass).

    Les plus récemment modifiés restent modifiables, dans la limite de la
    formule ; les autres restent consultables, exportables et supprimables,
    mais ne se modifient plus. Rien n'est effacé.
    """
    from app.models.dataset import Dataset

    maximum = limites(user_id)["projets"]
    if maximum == SANS_LIMITE:
        return set()
    projets = (Dataset.query.filter(Dataset.uploaded_by == user_id)
               .order_by(Dataset.updated_at.desc(), Dataset.created_at.desc()).all())
    return {d.id for d in projets[maximum:]}
