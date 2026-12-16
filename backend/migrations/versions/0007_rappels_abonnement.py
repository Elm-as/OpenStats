"""rappels de fin d'abonnement

Revision ID: 0007_rappels_abonnement
Revises: 0006_paiements
Create Date: 2026-12-17 10:00:00

"""
from alembic import op
import sqlalchemy as sa


revision = '0007_rappels_abonnement'
down_revision = '0006_paiements'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('abonnements') as batch:
        batch.add_column(sa.Column('rappels', sa.String(length=20), nullable=False, server_default=''))


def downgrade():
    with op.batch_alter_table('abonnements') as batch:
        batch.drop_column('rappels')
