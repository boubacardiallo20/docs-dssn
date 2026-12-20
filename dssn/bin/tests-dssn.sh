#!/usr/bin/env bash
# Lance les tests des ajouts DSSN (src/backend/dssn_docs) dans le conteneur backend,
# avec les réglages DSSN. Échoue si une mise à jour de Docs a cassé un ajout.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
docker compose run --rm -T \
  -e DJANGO_CONFIGURATION=Test \
  -e DJANGO_SETTINGS_MODULE=dssn_docs.settings \
  app-dev sh -c "python manage.py makemigrations dssn_docs --check --dry-run && pytest dssn_docs -p no:cacheprovider --no-cov -q"
