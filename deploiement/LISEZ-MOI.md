# Mettre OpenStats en ligne sur un serveur

Un seul serveur (VPS) fait tout tourner : l'interface et le https (Caddy), le
serveur Python, le worker de calcul, PostgreSQL et Redis.

## Première installation

1. Louer un serveur Linux (4 Go de mémoire au moins), installer Docker.
2. Faire pointer le domaine de l'application vers l'adresse IP du serveur.
3. Copier le dépôt dans `/opt/openstats`, puis :

       cd /opt/openstats/deploiement
       cp .env.exemple .env      # remplir chaque ligne
       docker compose up -d --build

4. Vérifier que `https://<domaine>/health` répond.

Le serveur refuse de démarrer si la configuration est incomplète, et dit quoi
corriger (`docker compose logs web`).

## Avant d'ouvrir

- Essai de charge depuis un autre ordinateur :
  `python scripts/essai_charge.py https://<domaine> --comptes 10 --tours 3`
- Sauvegarde : lancer `scripts/sauvegarde_docker.sh` une fois à la main, puis
  vérifier qu'elle se restaure avec `scripts/restauration_docker.sh <dossier>`
  (de préférence sur un second serveur, car la restauration remplace les données).
  Enfin l'ajouter à cron (voir l'en-tête du script) et copier les archives hors
  du serveur.
- Rappels de fin de pass (7 jours puis 1 jour avant) : une ligne cron par jour,
  par exemple à 9 h :
  `0 9 * * * cd /opt/openstats/deploiement && docker compose exec -T web flask --app run abonnement rappels`
  Il faut que SMTP soit configuré, sinon les e-mails sont seulement écrits dans les journaux.
- Renseigner l'hébergeur et le pays sur le site
  (`NEXT_PUBLIC_HEBERGEUR`, `NEXT_PUBLIC_HEBERGEMENT_PAYS`).

## Mise à jour

    cd /opt/openstats && git pull
    cd deploiement && docker compose up -d --build

Les migrations de la base s'appliquent au démarrage du serveur web.

## À savoir

- `scripts/sauvegarde.sh` sert à une installation sans Docker ; avec ce kit,
  utiliser `scripts/sauvegarde_docker.sh`.
- Ce kit n'a pas encore été lancé sur un vrai serveur : à faire pendant la
  préproduction.
