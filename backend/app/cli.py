"""Commandes d'administration : `flask --app run abonnement ...`."""

import click
from flask.cli import AppGroup

abonnement_cli = AppGroup("abonnement", help="Formules des comptes en ligne.")


@abonnement_cli.command("accorder")
@click.argument("email")
@click.argument("formule", type=click.Choice(["etudiant", "pro"]))
@click.argument("jours", type=int)
@click.option("--source", default="offert", show_default=True, help="offert, admin, saspay")
def accorder_cmd(email, formule, jours, source):
    """Donne FORMULE pendant JOURS jours au compte EMAIL (bêta-testeurs, gestes commerciaux)."""
    from app.core.formules import accorder
    from app.models.user import User

    user = User.query.filter_by(email=email.strip().lower()).first()
    if user is None:
        raise click.ClickException(f"Aucun compte pour {email}")
    a = accorder(user.id, formule, jours, source=source)
    click.echo(f"{email} : {formule} jusqu'au {a.fin:%d/%m/%Y}")


@abonnement_cli.command("voir")
@click.argument("email")
def voir_cmd(email):
    """Affiche la formule en cours et les périodes d'un compte."""
    from app.core.formules import formule_de
    from app.models.abonnement import Abonnement
    from app.models.user import User

    user = User.query.filter_by(email=email.strip().lower()).first()
    if user is None:
        raise click.ClickException(f"Aucun compte pour {email}")
    click.echo(f"Formule en cours : {formule_de(user.id)}")
    for a in Abonnement.query.filter_by(user_id=user.id).order_by(Abonnement.debut).all():
        click.echo(f"  {a.formule:9} {a.debut:%d/%m/%Y} -> {a.fin:%d/%m/%Y}  ({a.source})")


@abonnement_cli.command("rappels")
def rappels():
    """Envoie les rappels de fin de pass (7 jours, puis 1 jour avant). Une fois par jour."""
    from app.services.rappels import envoyer_rappels

    click.echo(f"{envoyer_rappels()} rappel(s) envoyé(s).")
