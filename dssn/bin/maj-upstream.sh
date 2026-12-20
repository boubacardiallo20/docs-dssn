#!/usr/bin/env bash
# Met la branche dssn à jour avec une version officielle de suitenumerique/docs.
# Usage : bash dssn/bin/maj-upstream.sh [tag]   (défaut : dernière version stable)
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
if [ -n "$(git status --porcelain)" ]; then
  echo "Des modifications ne sont pas commitées : commitez-les d'abord." >&2; exit 1
fi
git fetch upstream --tags --prune
tag=${1:-$(git tag --sort=-v:refname | grep -E '^v[0-9]+\.[0-9]+\.[0-9]+$' | head -1)}
actuel=$(git describe --tags --abbrev=0 --match 'v[0-9]*.[0-9]*.[0-9]*' --exclude '*-*' dssn)
echo "Version actuelle : $actuel   →   cible : $tag"
[ "$actuel" = "$tag" ] && { echo "Déjà à jour."; exit 0; }
echo "Fichiers d'origine touchés par dssn ET modifiés en amont (risque de conflit) :"
comm -12 <(git diff --name-only "$actuel" dssn -- . ':(exclude)dssn' | sort) \
         <(git diff --name-only "$actuel" "$tag" | sort) || true
git checkout -q dssn
git merge --no-ff -m "⬆️(dssn) mise à jour upstream $actuel → $tag" "$tag" || {
  echo; echo "Conflits à résoudre (git status), puis : git commit"; exit 1; }
echo "Fusion réussie. Vérification des ajouts DSSN…"
if bash dssn/bin/tests-dssn.sh; then
  echo "✅ Ajouts DSSN fonctionnels. Notez la mise à jour dans dssn/MODIFS.md."
else
  echo "❌ Un ajout DSSN ne fonctionne plus avec $tag : corriger avant d'aller plus loin." >&2
  echo "   (revenir en arrière : git reset --hard HEAD~1)" >&2
  exit 1
fi
