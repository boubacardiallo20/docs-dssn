#!/usr/bin/env bash
# Lance toute la suite de tests du backend (officielle + DSSN), avec nos réglages,
# et ne signale que les échecs inattendus.
#
#   bash dssn/bin/tests-backend.sh                 # tout (4 min environ)
#   bash dssn/bin/tests-backend.sh core/tests/documents/test_api_documents_retrieve.py
#
# Deux réglages de développement sont remis à leur valeur d'origine pour les
# tests : l'API externe et la connexion silencieuse, allumées pour Conversations
# (env.d/development/common.local). Les tests officiels les supposent éteintes.
#
# Échecs attendus, listés dans dssn/bin/tests-backend-attendus.txt : nos choix
# DSSN (menu « Traduire » réduit à 15 langues, sans l'espagnol de Colombie ni
# l'afrikaans des tests officiels).
#
# Les tests utilisent la base de test « test_impress » du même Postgres, et le
# seau MinIO de développement : ils notent les fichiers présents au départ et
# n'effacent que ceux qu'ils ont créés (src/backend/conftest.py).
#
# core/tests/test_integration_yhub_migration.py est écarté par défaut : il parle
# au yhub qui tourne, donc au nôtre, et y laisse 3 petits textes sans document à
# chaque passage (vu le 22/12/2026). Pour le lancer quand même :
#   DSSN_TESTS_YHUB=1 bash dssn/bin/tests-backend.sh
set -uo pipefail
cd "$(git rev-parse --show-toplevel)"
attendus="dssn/bin/tests-backend-attendus.txt"
sortie="$(mktemp)"
trap 'rm -f "$sortie"' EXIT

yhub_integ="core/tests/test_integration_yhub_migration.py"
cibles=()
for a in "$@"; do
  # Nommé explicitement, un fichier passe outre --ignore : on le retire ici.
  if [[ -z "${DSSN_TESTS_YHUB:-}" && "$a" == "$yhub_integ"* ]]; then
    echo "ℹ️  $a écarté (écrit dans notre yhub). DSSN_TESTS_YHUB=1 pour le lancer." >&2
    continue
  fi
  cibles+=("$a")
done
if [[ -z "${DSSN_TESTS_YHUB:-}" ]]; then
  cibles+=(--ignore="$yhub_integ")
fi
docker compose run --rm -T \
  -e DJANGO_CONFIGURATION=Test \
  -e OIDC_RESOURCE_SERVER_ENABLED=False \
  -e FRONTEND_SILENT_LOGIN_ENABLED=False \
  app-dev pytest -q -p no:cacheprovider --no-cov -n 8 -rfE "${cibles[@]}" \
  | sed 's/\x1b\[[0-9;]*m//g; s/\r//g' > "$sortie"

grep -aE 'passed|failed|error' "$sortie" | tail -1
mapfile -t echecs < <(grep -aE '^(FAILED|ERROR) ' "$sortie" | sed -E 's/^(FAILED|ERROR) //; s/ - .*//' | sort -u)
inattendus=()
for e in "${echecs[@]}"; do
  base="${e%%[*}"                      # sans les paramètres [user-editor]…
  grep -qxF "$base" <(grep -v '^#' "$attendus") || inattendus+=("$e")
done
echo "Échecs attendus (choix DSSN) : $(( ${#echecs[@]} - ${#inattendus[@]} ))"
if (( ${#inattendus[@]} )); then
  echo "❌ Échecs inattendus : ${#inattendus[@]}"
  printf '   %s\n' "${inattendus[@]}"
  echo "   Relancer un test seul pour écarter un test instable :"
  echo "   bash dssn/bin/tests-backend.sh '${inattendus[0]}'"
  exit 1
fi
echo "✅ Aucun échec inattendu."
