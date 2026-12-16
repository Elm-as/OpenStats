"""Codes de connexion par e-mail (mode SaaS)

Revision ID: a1c3e5f70b21
Revises: cf6f62a0e432
Create Date: 2026-12-16 07:00:00

"""
from alembic import op
import sqlalchemy as sa


revision = 'a1c3e5f70b21'
down_revision = 'cf6f62a0e432'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'login_codes',
        sa.Column('id', sa.String(length=8), nullable=False),
        sa.Column('email', sa.String(length=255), nullable=False),
        sa.Column('code_hash', sa.String(length=64), nullable=False),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('attempts', sa.Integer(), nullable=False),
        sa.Column('used', sa.Boolean(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_login_codes_email', 'login_codes', ['email'])


def downgrade():
    op.drop_index('ix_login_codes_email', table_name='login_codes')
    op.drop_table('login_codes')
