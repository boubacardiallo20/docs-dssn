# Registre des modifications

## Base officielle

| Date | Version upstream | Remarque |
|---|---|---|
| 2026-12-20 | v6.2.0 | création de la branche `dssn` |

## Fichiers d'origine modifiés

À vérifier en premier lors de chaque mise à jour : ce sont les seuls endroits
où un conflit peut apparaître. La liste réelle : `bash dssn/bin/modifs-upstream.sh`.

| Fichier | Modification | Raison | Depuis |
|---|---|---|---|
| — | aucun pour l'instant | | |

## Fichiers ajoutés (dossier `dssn/`)

| Fichier | Rôle |
|---|---|
| `dssn/README.md` | principe et commandes |
| `dssn/ETUDE.md` | étude et plan |
| `dssn/MODIFS.md` | ce registre |
| `dssn/bin/maj-upstream.sh` | fusion d'une nouvelle version officielle |
| `dssn/bin/modifs-upstream.sh` | liste des fichiers d'origine modifiés |
| `dssn/bin/tests-dssn.sh` | tests des ajouts DSSN (lancé par `maj-upstream.sh` après chaque fusion) |

## Fichiers ajoutés ailleurs (nouveaux, jamais en conflit)

| Fichier | Rôle |
|---|---|
| `src/backend/dssn_docs/` | application Django des ajouts DSSN |
| `src/backend/dssn_docs/settings.py` | reprend chaque configuration d'origine (`impress.settings`) et ajoute `dssn_docs` à `INSTALLED_APPS` |
| `src/backend/dssn_docs/admin.py`, `reglages.py`, `templates/` | page admin « Paramètres de Docs › Réglages de l'instance » (lecture seule, secrets masqués) |
| `src/backend/dssn_docs/migrations/0001_initial.py` | modèle non géré `Reglage` : aucune table, seulement la permission `view_reglage` |
| `src/backend/dssn_docs/langues.py` | langues du menu « Traduire » de l'IA : 14 langues de Django conservées + wolof ajouté ; 85 retirées, gardées en commentaire |
| `src/backend/dssn_docs/tests/` | 37 tests |

## Configuration requise (hors git)

Les ajouts backend ne s'activent que si l'environnement contient :

```
DJANGO_SETTINGS_MODULE=dssn_docs.settings
```

- dev : dans `env.d/development/common.local` (fait le 20/12/2026) ;
- production : dans les variables du backend (à la place de `impress.settings`).

Puis : `python manage.py migrate dssn_docs`.

## Historique des ajouts

| Date | Ajout |
|---|---|
| 2026-12-20 | page admin « Réglages de l'instance » |
| 2026-12-20 | wolof dans le menu « Traduire » de l'IA (langue cible uniquement) |
| 2026-12-20 | menu « Traduire » réduit à 15 langues : fr, wo, ar, en, pt, es, ru, zh-hans, de, it, ja, ko, tr, hi, sw |
