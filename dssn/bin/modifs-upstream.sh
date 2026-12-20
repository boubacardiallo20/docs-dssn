#!/usr/bin/env bash
# Compare la branche dssn à la version upstream sur laquelle elle repose.
# Seuls les fichiers d'origine MODIFIÉS ou SUPPRIMÉS peuvent créer des conflits
# lors d'une mise à jour ; les fichiers ajoutés n'en créent jamais.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
base=$(git merge-base dssn upstream/main 2>/dev/null || git describe --tags --abbrev=0 dssn)
echo "Base upstream : $(git describe --tags --exclude "*-*" "$base" 2>/dev/null || echo "$base")"
echo
echo "Fichiers d'origine modifiés ou supprimés (risque de conflit) :"
git diff --stat --diff-filter=MDR "$base" dssn -- . ':(exclude)dssn' | sed 's/^/  /'
[ -z "$(git diff --name-only --diff-filter=MDR "$base" dssn -- . ':(exclude)dssn')" ] && echo "  aucun ✅"
echo
echo "Fichiers ajoutés hors du dossier dssn/ (sans risque) :"
git diff --name-only --diff-filter=A "$base" dssn -- . ':(exclude)dssn' | sed 's/^/  /'
