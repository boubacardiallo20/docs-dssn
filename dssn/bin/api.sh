#!/usr/bin/env bash
# Appeler l'API de Docs comme le navigateur, avec un compte de test de Keycloak.
# Sert aux exercices de dssn/apprendre/. Docs doit tourner (make run).
#
#   bash dssn/bin/api.sh connexion [COMPTE]     # par défaut : webkit
#   bash dssn/bin/api.sh get    /documents/
#   bash dssn/bin/api.sh post   /documents/ '{"title": "Essai"}'
#   bash dssn/bin/api.sh patch  /documents/ID/ '{"title": "Autre"}'
#   bash dssn/bin/api.sh put    /documents/ID/link-configuration/ '{"link_reach": "restricted"}'
#   bash dssn/bin/api.sh delete /documents/ID/
#   bash dssn/bin/api.sh envoyer /documents/ID/attachment-upload/ fichier.png
#   bash dssn/bin/api.sh deconnexion
#   DSSN_COMPTE=chromium bash dssn/bin/api.sh get /users/me/   # un appel avec un autre compte connecté
#
# COMPTE : webkit, chromium ou firefox, les comptes de test e2e du royaume
# Keycloak de développement (docker/auth/realm.json). Le compte « impress »
# n'est pas proposé : c'est celui qu'on utilise pour de vrai.
# Les chemins commencent après /api/v1.0. Le cookie de session est gardé dans
# DSSN_API_COOKIES (par défaut : un fichier du dossier temporaire, propre au compte).
# Ne marche qu'avec le Keycloak de développement : jamais en production.
set -euo pipefail

API="${DSSN_API:-http://localhost:8071/api/v1.0}"
COMPTE_FICHIER="${XDG_RUNTIME_DIR:-/tmp}/docs-dssn-compte"
compte="${DSSN_COMPTE:-$(cat "$COMPTE_FICHIER" 2>/dev/null || echo webkit)}"
JAR="${DSSN_API_COOKIES:-${XDG_RUNTIME_DIR:-/tmp}/docs-dssn-$compte.cookies}"

usage() { sed -n '2,21p' "$0" | sed 's/^# \{0,1\}//'; exit 1; }

csrf() { awk '$6 == "csrftoken" { print $7 }' "$JAR" 2>/dev/null | tail -1; }

appel() {  # méthode, chemin, [corps JSON]
  local args=(-s -b "$JAR" -c "$JAR" -X "$1" -w '\n%{http_code}\n'
              -H "X-CSRFToken: $(csrf)" -H "Referer: ${API%/api/*}/")
  [[ $# -ge 3 ]] && args+=(-H 'Content-Type: application/json' --data-binary "$3")
  curl "${args[@]}" "$API$2" | afficher
}

afficher() {  # le corps (mis en forme s'il est en JSON), puis le code HTTP
  local tout code corps
  tout="$(cat)"; code="${tout##*$'\n'}"; corps="${tout%$'\n'*}"
  if [[ -n "$corps" ]] && command -v python3 >/dev/null; then
    printf '%s' "$corps" | python3 -m json.tool --no-ensure-ascii 2>/dev/null || printf '%s\n' "$corps"
  else
    [[ -n "$corps" ]] && printf '%s\n' "$corps"
  fi
  echo "HTTP $code" >&2
}

connexion() {
  local nom="${1:-webkit}" page action
  case "$nom" in webkit|chromium|firefox) ;; *) echo "Compte inconnu : $nom (webkit, chromium, firefox)" >&2; exit 1;; esac
  echo "$nom" > "$COMPTE_FICHIER"
  JAR="${DSSN_API_COOKIES:-${XDG_RUNTIME_DIR:-/tmp}/docs-dssn-$nom.cookies}"
  rm -f "$JAR"; touch "$JAR"; chmod 600 "$JAR"
  # 1. Docs renvoie vers la page de connexion de Keycloak.
  page="$(curl -s -b "$JAR" -c "$JAR" -L "$API/authenticate/")"
  action="$(grep -o 'action="[^"]*"' <<<"$page" | head -1 | sed 's/^action="//; s/"$//; s/&amp;/\&/g')"
  [[ -n "$action" ]] || { echo "Pas de page de connexion : Keycloak tourne-t-il ?" >&2; exit 1; }
  # 2. On remplit le formulaire ; Keycloak renvoie vers Docs, qui ouvre la session.
  curl -s -b "$JAR" -c "$JAR" -L -o /dev/null \
    --data-urlencode "username=user-e2e-$nom" --data-urlencode "password=password-e2e-$nom" "$action"
  appel GET /users/me/
}

case "${1:-}" in
  connexion) shift; connexion "$@" ;;
  get)     [[ $# -eq 2 ]] || usage; appel GET "$2" ;;
  delete)  [[ $# -eq 2 ]] || usage; appel DELETE "$2" ;;
  post|patch|put)
    [[ $# -ge 2 ]] || usage
    m="$(tr '[:lower:]' '[:upper:]' <<<"$1")"
    if [[ $# -ge 3 ]]; then appel "$m" "$2" "$3"; else appel "$m" "$2"; fi ;;
  envoyer)
    [[ $# -eq 3 && -f "$3" ]] || usage
    # Le type du fichier compte : envoyé comme binaire, un .md serait lu comme du Yjs.
    case "$3" in
      *.md) type=text/markdown ;;
      *.docx) type=application/vnd.openxmlformats-officedocument.wordprocessingml.document ;;
      *) type="$(file --mime-type -b "$3")" ;;
    esac
    curl -s -b "$JAR" -c "$JAR" -w '\n%{http_code}\n' -H "X-CSRFToken: $(csrf)" \
      -H "Referer: ${API%/api/*}/" -F "file=@$3;type=$type" "$API$2" | afficher ;;
  deconnexion) rm -f "$JAR"; echo "Session de test effacée." ;;
  *) usage ;;
esac
