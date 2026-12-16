"""
Export de toutes les données d'un compte en ligne, dans une archive ZIP lisible
sans OpenStats : JSON pour les réglages et le travail, CSV pour les données.
"""

from __future__ import annotations

import io
import json
import re
import zipfile
from datetime import datetime, timezone

LISEZ_MOI = """Export OpenStats
================

Cette archive contient toutes les données de votre compte OpenStats en ligne,
au {date}.

- compte.json : votre compte, votre formule, vos abonnements et paiements.
- projets/<nom>/projet.json : le projet (réglages des variables, Flux, contrat).
- projets/<nom>/versions/v<n>.csv : chaque version du jeu de données.
- projets/<nom>/analyses.json : les analyses lancées et leurs résultats résumés.
- fichiers_importes/ : les fichiers tels que vous les avez importés.
- scripts.json : vos scripts Python et R.

Les CSV utilisent la virgule comme séparateur et l'encodage UTF-8.
"""


def _nom_sur(texte: str) -> str:
    return re.sub(r"[^\\w.-]+", "_", texte, flags=re.UNICODE).strip("_")[:60] or "projet"


def _json(obj) -> str:
    return json.dumps(obj, ensure_ascii=False, indent=2, default=str)


def construire_export(user) -> io.BytesIO:
    from app.core.formules import formule_de
    from app.models.abonnement import Abonnement
    from app.models.analysis import AnalysisResult
    from app.models.dataset import Dataset, DatasetVersion
    from app.models.extension import UserScript
    from app.models.paiement import Paiement
    from app.services.storage_service import storage

    tampon = io.BytesIO()
    maintenant = datetime.now(timezone.utc)
    with zipfile.ZipFile(tampon, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("LISEZ-MOI.txt", LISEZ_MOI.format(date=maintenant.strftime("%d/%m/%Y")))
        z.writestr("compte.json", _json({
            "compte": user.to_dict(),
            "formule": formule_de(user.id),
            "abonnements": [a.to_dict() for a in Abonnement.query.filter_by(user_id=user.id).all()],
            "paiements": [p.to_dict() for p in Paiement.query.filter_by(user_id=user.id).all()],
            "exporte_le": maintenant.isoformat(),
        }))

        deja = set()
        for ds in Dataset.query.filter_by(uploaded_by=user.id).all():
            nom = _nom_sur(ds.name)
            if nom in deja:
                nom = f"{nom}_{ds.id}"
            deja.add(nom)
            racine = f"projets/{nom}"
            fiche = ds.to_dict()
            fiche.update({
                "flux": ds.flux,
                "contrat_information": ds.information_contract,
                "colonnes_exclues": ds.excluded_columns,
                "types_forces": ds.type_overrides,
            })
            z.writestr(f"{racine}/projet.json", _json(fiche))

            versions = DatasetVersion.query.filter_by(dataset_id=ds.id).order_by(DatasetVersion.version_number).all()
            for v in versions:
                try:
                    df = storage.load_dataframe(ds.id, v.version_number)
                except Exception:
                    continue  # fichier absent : on exporte le reste
                z.writestr(f"{racine}/versions/v{v.version_number}_{_nom_sur(v.label)}.csv",
                           df.to_csv(index=False).encode("utf-8"))

            analyses = AnalysisResult.query.filter_by(dataset_id=ds.id).all()
            if analyses:
                z.writestr(f"{racine}/analyses.json", _json([a.to_dict() for a in analyses]))

        dossier = storage.dossier_compte(user.id) / "televersements"
        if dossier.is_dir():
            for f in dossier.rglob("*"):
                if f.is_file():
                    z.write(f, f"fichiers_importes/{f.relative_to(dossier).as_posix()}")

        scripts = UserScript.query.filter_by(user_id=user.id).all()
        if scripts:
            z.writestr("scripts.json", _json([s.to_dict() for s in scripts]))

    tampon.seek(0)
    return tampon
