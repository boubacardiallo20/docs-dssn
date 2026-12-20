#!/usr/bin/env bash
# Liste les fichiers d'origine (hors dossier dssn/) modifiés par la branche dssn
# par rapport à la version upstream sur laquelle elle repose.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
base=$(git merge-base dssn upstream/main 2>/dev/null || git describe --tags --abbrev=0 dssn)
echo "Base upstream : $(git describe --tags --exclude "*-*" "$base" 2>/dev/null || echo "$base")"
echo "Fichiers d'origine modifiés par dssn :"
git diff --stat "$base" dssn -- . ':(exclude)dssn'
