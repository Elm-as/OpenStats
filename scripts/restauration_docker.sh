#!/usr/bin/env bash
# Restaure une sauvegarde faite par sauvegarde_docker.sh.
#
#   scripts/restauration_docker.sh /var/backups/openstats/2027-02-16_0330
#
# REMPLACE la base et les fichiers actuels. Le service web et le worker sont
# arrêtés pendant la restauration, puis relancés.

set -euo pipefail

source_dir="${1:?Indiquez le dossier de la sauvegarde}"
[[ -f "$source_dir/base.dump" && -f "$source_dir/donnees.tar.gz" ]] \
  || { echo "base.dump ou donnees.tar.gz absent de $source_dir" >&2; exit 1; }

RACINE="$(cd "$(dirname "$0")/.." && pwd)"
cd "$RACINE/deploiement"

read -r -p "Remplacer la base et les fichiers actuels par $source_dir ? (oui/non) " reponse
[[ "$reponse" == "oui" ]] || { echo "Abandon."; exit 1; }

docker compose stop web worker
echo "[$(date -Is)] Base de données"
docker compose exec -T postgres pg_restore -U openstats --clean --if-exists --no-owner -d openstats < "$source_dir/base.dump"
echo "[$(date -Is)] Fichiers (/data)"
docker compose run --rm --no-deps -T --entrypoint sh web -c "rm -rf /data/* && tar -xzf - -C /data" < "$source_dir/donnees.tar.gz"
docker compose start web worker
echo "[$(date -Is)] Restauration terminée."
