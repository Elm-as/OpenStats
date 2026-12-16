"""Reçu PDF d'un paiement de pass (preuve de paiement, pas une facture fiscale)."""

from __future__ import annotations

import io

from flask import current_app
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.core.formules import FORMULES


def _fcfa(montant: int) -> str:
    return f"{montant:,}".replace(",", " ") + " FCFA"


def _duree(mois: int) -> str:
    return "1 an" if mois == 12 else f"{mois} mois"


def recu_pdf(paiement, email: str) -> bytes:
    cfg = current_app.config
    styles = getSampleStyleSheet()
    vendeur = cfg.get("RECU_VENDEUR") or "OpenStats"
    adresse = cfg.get("RECU_ADRESSE") or ""
    date = (paiement.paye_le or paiement.cree_le).strftime("%d/%m/%Y")

    lignes = [
        ["Référence", paiement.id],
        ["Date de paiement", date],
        ["Client", email],
        ["Formule", f"{FORMULES[paiement.formule]['nom']}, pass de {_duree(paiement.mois)} ({paiement.jours} jours)"],
        ["Montant payé", _fcfa(paiement.montant)],
        ["Moyen de paiement", "SasPay (mobile money ou carte)"],
    ]
    if paiement.transaction_saspay:
        lignes.append(["Transaction SasPay", paiement.transaction_saspay])

    tableau = Table(lignes, colWidths=[5 * cm, 11 * cm])
    tableau.setStyle(TableStyle([
        ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
        ("LINEBELOW", (0, 0), (-1, -1), 0.4, colors.lightgrey),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))

    flux = io.BytesIO()
    doc = SimpleDocTemplate(flux, pagesize=A4, title=f"Reçu {paiement.id}",
                            leftMargin=2.5 * cm, rightMargin=2.5 * cm, topMargin=2.5 * cm)
    elements = [Paragraph(vendeur, styles["Title"])]
    if adresse:
        elements.append(Paragraph(adresse, styles["Normal"]))
    elements += [
        Spacer(1, 0.6 * cm),
        Paragraph("Reçu de paiement", styles["Heading2"]),
        Spacer(1, 0.3 * cm),
        tableau,
        Spacer(1, 0.8 * cm),
        Paragraph("Ce reçu atteste du paiement du pass ci-dessus. Le pass s'arrête seul à sa date de fin, "
                  "sans renouvellement automatique.", styles["Normal"]),
    ]
    doc.build(elements)
    return flux.getvalue()
