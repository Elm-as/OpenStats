"""paiements

Revision ID: 0006_paiements
Revises: 0005_abonnements
Create Date: 2026-12-16 18:00:00

"""
from alembic import op
import sqlalchemy as sa


revision = '0006_paiements'
down_revision = '0005_abonnements'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'paiements',
        sa.Column('id', sa.String(length=20), nullable=False),
        sa.Column('user_id', sa.String(length=8), nullable=False),
        sa.Column('formule', sa.String(length=20), nullable=False),
        sa.Column('mois', sa.Integer(), nullable=False),
        sa.Column('jours', sa.Integer(), nullable=False),
        sa.Column('montant', sa.Integer(), nullable=False),
        sa.Column('statut', sa.String(length=20), nullable=False),
        sa.Column('session_saspay', sa.String(length=120), nullable=True),
        sa.Column('transaction_saspay', sa.String(length=120), nullable=True),
        sa.Column('cree_le', sa.DateTime(timezone=True), nullable=False),
        sa.Column('paye_le', sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], name='fk_paiements_user_id', ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_paiements_user', 'paiements', ['user_id'], unique=False)


def downgrade():
    op.drop_index('ix_paiements_user', table_name='paiements')
    op.drop_table('paiements')
