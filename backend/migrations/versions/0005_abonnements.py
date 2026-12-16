"""abonnements

Revision ID: 0005_abonnements
Revises: 0004_flux
Create Date: 2026-12-16 17:00:00

"""
from alembic import op
import sqlalchemy as sa


revision = '0005_abonnements'
down_revision = '0004_flux'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'abonnements',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('user_id', sa.String(length=8), nullable=False),
        sa.Column('formule', sa.String(length=20), nullable=False),
        sa.Column('debut', sa.DateTime(timezone=True), nullable=False),
        sa.Column('fin', sa.DateTime(timezone=True), nullable=False),
        sa.Column('source', sa.String(length=20), nullable=False),
        sa.Column('reference', sa.String(length=120), nullable=True),
        sa.Column('cree_le', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], name='fk_abonnements_user_id', ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_abonnements_user_fin', 'abonnements', ['user_id', 'fin'], unique=False)


def downgrade():
    op.drop_index('ix_abonnements_user_fin', table_name='abonnements')
    op.drop_table('abonnements')
