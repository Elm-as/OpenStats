"""
Abonnements en ligne : passes prépayés payés par SasPay.

1. Le compte choisit un pass : on crée une commande (Paiement) puis une page
   de paiement SasPay, et on renvoie son adresse.
2. SasPay notifie le webhook, signé. C'est le seul endroit où un pass est
   accordé : le retour du navigateur ne prouve rien, on peut l'atteindre sans
   avoir payé.
3. Le pass s'ajoute à la suite des jours restants (app/core/formules.accorder).
"""

import json
import logging
from datetime import datetime, timezone

from flask import current_app, g, jsonify, request

from app.api.v1 import api_v1_bp
from app.core.auth import login_required
from app.extensions import db

logger = logging.getLogger(__name__)


def _hors_ligne():
    if not current_app.config.get("SAAS_MODE", False):
        return jsonify({"error": "Les abonnements concernent la version en ligne."}), 404
    return None


@api_v1_bp.route("/abonnement/offres", methods=["GET"])
@login_required
def offres_abonnement():
    """Passes en vente, avec ce que chaque formule permet."""
    from app.core.formules import FORMULES, PASSES
    passes = [
        {"formule": f, "nom": FORMULES[f]["nom"], "mois": m, "prix": prix, "jours": jours,
         "prix_par_mois": round(prix / m)}
        for (f, m), (prix, jours) in PASSES.items()
    ]
    return jsonify({
        "passes": passes,
        "formules": {k: {kk: v for kk, v in d.items()} for k, d in FORMULES.items()},
        "paiement_ouvert": bool(current_app.config.get("SASPAY_SECRET_KEY")),
    })


@api_v1_bp.route("/abonnement/paiement", methods=["POST"])
@login_required
def creer_paiement():
    """Crée la commande et la page de paiement SasPay ; renvoie son adresse."""
    refus = _hors_ligne()
    if refus:
        return refus
    from app.core.formules import FORMULES, PASSES
    from app.models.paiement import Paiement
    from app.services.saspay import PaiementIndisponible, creer_session

    corps = request.get_json(silent=True) or {}
    formule = str(corps.get("formule") or "")
    try:
        mois = int(corps.get("mois") or 0)
    except (TypeError, ValueError):
        mois = 0
    if (formule, mois) not in PASSES:
        return jsonify({"error": "Ce pass n'existe pas.", "code": "pass_inconnu"}), 400
    prix, jours = PASSES[(formule, mois)]

    user = g.current_user
    p = Paiement(user_id=user.id, formule=formule, mois=mois, jours=jours, montant=prix)
    db.session.add(p)
    db.session.commit()

    duree = "1 mois" if mois == 1 else f"{mois} mois"
    try:
        session = creer_session(
            montant_xof=prix,
            description=f"OpenStats en ligne, formule {FORMULES[formule]['nom']}, {duree}",
            email=user.email,
            metadonnees={"commande": p.id, "formule": formule, "mois": str(mois)},
            url_retour=f"{current_app.config['APP_URL'].rstrip('/')}/settings?paiement={p.id}",
        )
    except PaiementIndisponible:
        logger.exception("Page de paiement non créée pour %s", p.id)
        p.statut = "echoue"
        db.session.commit()
        return jsonify({
            "error": "Le paiement n'est pas disponible pour le moment. Réessayez un peu plus tard.",
            "code": "paiement_indisponible",
        }), 503

    p.session_saspay = session["id"]
    db.session.commit()
    return jsonify({"url": session["url"], "reference": p.id}), 201


@api_v1_bp.route("/abonnement/paiements", methods=["GET"])
@login_required
def mes_paiements():
    """Paiements du compte, du plus récent au plus ancien (reçus)."""
    from app.models.paiement import Paiement
    rows = (Paiement.query.filter_by(user_id=g.current_user.id)
            .filter(Paiement.statut != "echoue")
            .order_by(Paiement.cree_le.desc()).all())
    return jsonify({"paiements": [p.to_dict() for p in rows]})


@api_v1_bp.route("/abonnement/paiements/<reference>", methods=["GET"])
@login_required
def etat_paiement(reference):
    """État d'une commande, pour la page de retour après paiement."""
    from app.models.paiement import Paiement
    p = Paiement.query.filter_by(id=reference, user_id=g.current_user.id).first()
    if p is None:
        return jsonify({"error": "Paiement introuvable"}), 404
    return jsonify(p.to_dict())


@api_v1_bp.route("/abonnement/paiements/<reference>/recu.pdf", methods=["GET"])
@login_required
def recu_paiement(reference):
    """Reçu PDF d'un paiement confirmé."""
    from flask import send_file
    import io
    from app.models.paiement import Paiement
    from app.services.recu import recu_pdf
    p = Paiement.query.filter_by(id=reference, user_id=g.current_user.id).first()
    if p is None or p.statut != "paye":
        return jsonify({"error": "Reçu introuvable : ce paiement n'est pas confirmé."}), 404
    return send_file(io.BytesIO(recu_pdf(p, g.current_user.email)), mimetype="application/pdf",
                     as_attachment=True, download_name=f"recu_{p.id}.pdf")


@api_v1_bp.route("/abonnement/webhook/saspay", methods=["POST"])
def webhook_saspay():
    """Notification SasPay. Publique, mais rien n'est cru sans signature valide."""
    from app.core.formules import accorder
    from app.models.paiement import Paiement
    from app.services.saspay import webhook_authentique

    corps_brut = request.get_data(cache=False)
    if not webhook_authentique(corps_brut, request.headers.get("X-Webhook-Signature"),
                               request.headers.get("X-Webhook-Timestamp")):
        logger.warning("[webhook saspay] signature refusée")
        return jsonify({"error": "signature invalide"}), 401
    try:
        evenement = json.loads(corps_brut)
    except ValueError:
        return jsonify({"error": "charge illisible"}), 400

    if evenement.get("event") != "transaction.success":
        # Acquitté sans traitement : une erreur ferait réessayer SasPay pour rien.
        return jsonify({"recu": True})

    data = evenement.get("data") or {}
    commande = (data.get("metadata") or {}).get("commande")
    # Verrou de ligne (PostgreSQL) : deux notifications simultanées n'accordent qu'une fois.
    p = Paiement.query.filter_by(id=commande).with_for_update().first() if commande else None
    if p is None:
        logger.error("[webhook saspay] commande inconnue %s", commande)
        return jsonify({"error": "commande inconnue"}), 422

    if p.statut == "paye":
        db.session.rollback()
        return jsonify({"recu": True, "deja_traite": True})

    try:
        montant = float(data.get("amount") or 0)
    except (TypeError, ValueError):
        montant = 0
    if (data.get("currency") or "XOF") != "XOF" or montant + 0.5 < p.montant:
        db.session.rollback()
        logger.error("[webhook saspay] montant inattendu pour %s : %s %s", p.id, data.get("amount"), data.get("currency"))
        return jsonify({"error": "montant inattendu"}), 422

    p.statut = "paye"
    p.paye_le = datetime.now(timezone.utc)
    p.transaction_saspay = str(data.get("reference") or data.get("id") or "")[:120]
    accorder(p.user_id, p.formule, p.jours, source="saspay", reference=p.id)  # valide aussi le paiement
    logger.info("[webhook saspay] pass accordé : %s %s mois pour %s", p.formule, p.mois, p.user_id)
    return jsonify({"recu": True})
