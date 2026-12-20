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
| `src/frontend/apps/impress/src/features/docs/doc-editor/components/BlockNoteEditor.tsx` | 1 import + 1 ligne `<DicteeDSSN doc={doc} />` dans `<BlockNoteView>`, repérées par `DSSN` | afficher l'enregistreur de dictée dans l'éditeur | 2026-12-20 |
| `src/frontend/apps/impress/src/features/docs/doc-editor/components/BlockNoteSuggestionMenu.tsx` | 1 import + ajout de `getDicteeSlashMenuItems()` à la liste filtrée du menu « / », repérés par `DSSN` | entrée « Dictée vocale » du menu « / » | 2026-12-20 |

En cas de conflit sur ces fichiers lors d'une mise à jour : garder la version
officielle, puis remettre les lignes marquées `DSSN` (elles ne dépendent de
rien d'autre que de `@/features/dssn/dictee`).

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
| `src/backend/dssn_docs/urls.py` | URL d'origine (`impress.urls`) + routes `api/v1.0/dssn/…` ; activé par `ROOT_URLCONF` dans `dssn_docs/settings.py` |
| `src/backend/dssn_docs/dictee.py`, `views.py`, `serializers.py`, `throttling.py` | dictée vocale : contrôle de l'audio (sérialiseur DRF), quotas en minutes d'audio, débit par agent (`UserRateThrottle`), transcription (voir `dssn/DICTEE.md`) |
| `src/backend/dssn_docs/tests/` | 97 tests (dont 60 pour la dictée), `conftest.py` |
| `src/frontend/apps/impress/src/features/dssn/dictee/` | enregistreur de dictée : découpage aux pauses (`decoupeur.ts`, 19 tests vitest dans `__tests__/`), micro, bloc + panneau repris des composants de Docs/BlockNote, placement, traductions (`i18n.ts`), menu « / » |

## Configuration requise (hors git)

Les ajouts backend ne s'activent que si l'environnement contient :

```
DJANGO_SETTINGS_MODULE=dssn_docs.settings
```

- dev : dans `env.d/development/common.local` (fait le 20/12/2026) ;
- production : dans les variables du backend (à la place de `impress.settings`).

Puis : `python manage.py migrate dssn_docs`.

Dictée vocale (éteinte par défaut) : `DSSN_DICTEE_ENABLED=True`, avec
`AI_FEATURE_ENABLED=True` et un fournisseur compatible OpenAI
(`OPENAI_SDK_BASE_URL`, `OPENAI_SDK_API_KEY`). Allumée en dev seulement
(`env.d/development/common.local`). Autres réglages : `dssn/DICTEE.md`.

## Historique des ajouts

| Date | Ajout |
|---|---|
| 2026-12-20 | page admin « Réglages de l'instance » |
| 2026-12-20 | wolof dans le menu « Traduire » de l'IA (langue cible uniquement) |
| 2026-12-20 | menu « Traduire » réduit à 15 langues : fr, wo, ar, en, pt, es, ru, zh-hans, de, it, ja, ko, tr, hi, sw |
| 2026-12-20 | dictée vocale (développement) : endpoint, quotas en minutes, enregistreur dans l'éditeur, dictée traduite |
| 2026-12-20 | dictée vocale : alignement sur le code de Docs (sérialiseur, débit DRF, `fetchAPI`/`APIError`, `FilePanel`, i18n) et validation de robustesse (sons et pannes, voir `dssn/DICTEE.md` § 2) |
