#!/usr/bin/env bash
# Sauvegarde nocturne d'OpenStats installé avec Docker (dossier deploiement/).
#
# Sauvegarde la base PostgreSQL et tout le volume des fichiers (/data :
# jeux de données des comptes, imports, rapports). À lancer chaque nuit :
#   30 3 * * * /opt/openstats/scripts/sauvegarde_docker.sh >> /var/log/openstats-sauvegarde.log 2>&1
#
# Variables facultatives :
#   SAUVEGARDE_DIR      où ranger les archives (défaut : /var/backups/openstats)
#   SAUVEGARDE_JOURS    nombre de jours gardés (défaut : 14)
#
# Une sauvegarde restée sur le même disque ne protège pas d'une panne du
# serveur : copiez SAUVEGARDE_DIR ailleurs (rclone, rsync, boîte de stockage).
# Restauration : scripts/restauration_docker.sh <dossier>

set -euo pipefail

RACINE="$(cd "$(dirname "$0")/.." && pwd)"
cd "$RACINE/deploiement"
SAUVEGARDE_DIR="${SAUVEGARDE_DIR:-/var/backups/openstats}"
SAUVEGARDE_JOURS="${SAUVEGARDE_JOURS:-14}"

cible="$SAUVEGARDE_DIR/$(date +%Y-%m-%d_%H%M)"
mkdir -p "$cible"
chmod 700 "$SAUVEGARDE_DIR"

echo "[$(date -Is)] Base de données"
docker compose exec -T postgres pg_dump -U openstats --format=custom --no-owner openstats > "$cible/base.dump"

echo "[$(date -Is)] Fichiers (/data)"
docker compose exec -T web tar -czf - -C /data . > "$cible/donnees.tar.gz"

# Contrôle : une archive vide ou illisible fait échouer la sauvegarde.
[[ -s "$cible/base.dump" ]] || { echo "base.dump vide" >&2; exit 1; }
docker compose exec -T postgres pg_restore --list < "$cible/base.dump" > /dev/null
tar -tzf "$cible/donnees.tar.gz" > /dev/null

echo "[$(date -Is)] Nettoyage au-delà de $SAUVEGARDE_JOURS jours"
find "$SAUVEGARDE_DIR" -mindepth 1 -maxdepth 1 -type d -mtime "+$SAUVEGARDE_JOURS" -exec rm -rf {} +

echo "[$(date -Is)] Terminé : $cible ($(du -sh "$cible" | cut -f1))"
