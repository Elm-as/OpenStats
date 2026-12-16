#!/usr/bin/env bash
# Sauvegarde nocturne d'OpenStats en ligne : base PostgreSQL + fichiers des comptes.
#
# À lancer chaque nuit sur le serveur, par exemple avec cron :
#   30 3 * * * /opt/openstats/scripts/sauvegarde.sh >> /var/log/openstats-sauvegarde.log 2>&1
#
# Variables (lues dans l'environnement ou dans backend/.env) :
#   DATABASE_URL        adresse PostgreSQL de production
#   DATA_DIR            dossier des données (contient comptes/)
#   SAUVEGARDE_DIR      où ranger les archives (défaut : /var/backups/openstats)
#   SAUVEGARDE_JOURS    nombre de jours gardés (défaut : 14)
#
# Une sauvegarde restée sur le même disque ne protège pas d'une panne du
# serveur : copiez SAUVEGARDE_DIR ailleurs (rclone, rsync, boîte de stockage).

set -euo pipefail

RACINE="$(cd "$(dirname "$0")/.." && pwd)"
if [[ -f "$RACINE/backend/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "$RACINE/backend/.env"
  set +a
fi

: "${DATABASE_URL:?DATABASE_URL manquant}"
DATA_DIR="${DATA_DIR:-$RACINE/backend/data}"
SAUVEGARDE_DIR="${SAUVEGARDE_DIR:-/var/backups/openstats}"
SAUVEGARDE_JOURS="${SAUVEGARDE_JOURS:-14}"

horodatage="$(date +%Y-%m-%d_%H%M)"
cible="$SAUVEGARDE_DIR/$horodatage"
mkdir -p "$cible"
chmod 700 "$SAUVEGARDE_DIR"

# pg_dump ne connaît pas le préfixe de pilote SQLAlchemy.
url_pg="${DATABASE_URL/postgresql+psycopg2:\/\//postgresql://}"

echo "[$(date -Is)] Base de données"
pg_dump --format=custom --no-owner --file="$cible/base.dump" "$url_pg"

echo "[$(date -Is)] Fichiers des comptes"
if [[ -d "$DATA_DIR/comptes" ]]; then
  tar -czf "$cible/comptes.tar.gz" -C "$DATA_DIR" comptes
fi

# Contrôle : une archive vide ou illisible doit faire échouer la sauvegarde.
pg_restore --list "$cible/base.dump" > /dev/null
[[ ! -f "$cible/comptes.tar.gz" ]] || tar -tzf "$cible/comptes.tar.gz" > /dev/null

echo "[$(date -Is)] Nettoyage au-delà de $SAUVEGARDE_JOURS jours"
find "$SAUVEGARDE_DIR" -mindepth 1 -maxdepth 1 -type d -mtime "+$SAUVEGARDE_JOURS" -exec rm -rf {} +

echo "[$(date -Is)] Terminé : $cible ($(du -sh "$cible" | cut -f1))"

# Restauration :
#   pg_restore --clean --no-owner -d "$url_pg" <dossier>/base.dump
#   tar -xzf <dossier>/comptes.tar.gz -C "$DATA_DIR"
