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
| `src/frontend/apps/impress/src/features/docs/doc-editor/components/BlockNoteEditor.tsx` | 1 import + `...blocsPageDeGarde` dans `blockSpecs` + `...inlinesPageDeGarde` dans `inlineContentSpecs`, repérés par `DSSN` | blocs et titre en ligne de la page de garde dans le schéma | 2026-12-20 |
| `src/frontend/apps/impress/src/features/docs/doc-editor/components/BlockNoteSuggestionMenu.tsx` | 2 imports + ajout de `getDicteeSlashMenuItems()` et `getPageDeGardeSlashMenuItems(editor)` à la liste filtrée du menu « / », repérés par `DSSN` | entrées « Dictée vocale » et « Modèles officiels » du menu « / » | 2026-12-20 |
| `src/frontend/apps/impress/src/features/docs/doc-export/mappingPDF.ts`, `mappingDocx.tsx`, `mappingODT.ts` | dans chacun : 1 import + `...exportPageDeGardeXXX.blocs` dans `blockMapping` + `...exportPageDeGardeXXX.inlines` dans `inlineContentMapping`, repérés par `DSSN` | export PDF, Word, ODT de la page de garde (chaque type du schéma doit avoir sa correspondance) | 2026-12-20 |
| `src/frontend/apps/impress/src/features/docs/doc-comments/extensions/InlineNodeCommentsExtension.ts` | 1 ligne : `'titreDocument'` dans `COMMENTABLE_INLINE_NODES`, repérée par `DSSN` | les commentaires posés sur le titre du document sont gardés (exigé par le test `inlineNodeCommentsSchema` de Docs) | 2026-12-21 |
| `src/frontend/apps/impress/src/features/docs/doc-export/hooks/useExportXL.tsx` | 2 imports + `preparerExport(...)` autour du document exporté, `...optionsPDF(...)`, `sectionWord(...)`, `numeroterODT(...)`, repérés par `DSSN` | sommaire et numérotation des pages (PDF, Word, ODT) | 2026-12-21 |
| `src/frontend/apps/impress/src/features/docs/doc-export/components/ModalExport.tsx` | 1 import + `<CaseNumerotation>` sous le choix du format, repérés par `DSSN` | case « Numéroter les pages » | 2026-12-21 |
| `src/frontend/apps/impress/cunningham.ts` | 1 import + thème `dssn`, repérés par `DSSN` | couleurs du Sénégal (voir `dssn/THEME.md`) | 2026-12-21 |
| `src/frontend/apps/impress/src/cunningham/cunningham-tokens.css`, `cunningham-tokens.ts` | **fichiers générés** : thème `dssn` ajouté | en cas de conflit : version officielle, puis régénérer (`dssn/THEME.md`) | 2026-12-21 |
| `env.d/development/common` | `FRONTEND_THEME=dssn` et `THEME_CUSTOMIZATION_FILE_PATH`, repérés par `DSSN` | activer le thème | 2026-12-21 |
| `src/frontend/apps/impress/src/pages/globals.css` | 1 ligne `@import` de `icones.css`, repérée par `DSSN` | icônes de documents en vert | 2026-12-21 |
| `src/frontend/apps/impress/src/features/home/components/HomeBanner.tsx`, `src/features/header/components/HeaderIcon.tsx` | dans chacun : 1 import + 1 ligne `useImageDSSN(...)`, repérés par `DSSN`, et la source de l'image | illustration et icône animée en vert | 2026-12-21 |
| `src/frontend/servers/y-provider/src/blockSpecs/index.ts` | 1 import + `gardeTexte`, `gardeEmbleme`, `sommaire` dans les blocs et `titreDocument` dans les contenus en ligne, repérés par `DSSN` | le schéma du serveur doit rester celui de l'éditeur | 2026-12-20 |

En cas de conflit sur ces fichiers lors d'une mise à jour : garder la version
officielle, puis remettre les lignes marquées `DSSN` (elles ne dépendent de
rien d'autre que de `@/features/dssn/dictee`, `@/features/dssn/page-garde`, `@/features/dssn/numerotation` et
`./PageDeGarde` pour y-provider).

## Fichiers ajoutés (dossier `dssn/`)

| Fichier | Rôle |
|---|---|
| `dssn/README.md` | principe et commandes |
| `dssn/ETUDE.md` | étude et plan |
| `dssn/MODIFS.md` | ce registre |
| `dssn/PAGE-DE-GARDE.md` | page de garde officielle : utilisation, exports, fichiers |
| `dssn/bin/maj-upstream.sh` | fusion d'une nouvelle version officielle |
| `dssn/bin/modifs-upstream.sh` | liste des fichiers d'origine modifiés |
| `dssn/bin/tests-dssn.sh` | tests des ajouts DSSN (lancé par `maj-upstream.sh` après chaque fusion) |
| `dssn/bin/tests-backend.sh`, `tests-backend-attendus.txt` | toute la suite backend avec nos réglages ; ne signale que les échecs inattendus (10 attendus : langues DSSN) ; écarte le test qui écrit dans le yhub en marche |
| `dssn/bin/api.sh` | appels à l'API avec un compte de test (session, jeton CSRF, envoi de fichiers typés) |
| `dssn/apprendre/` | guide « Maîtriser Docs étape par étape », 16 chapitres |

## Fichiers ajoutés ailleurs (nouveaux, jamais en conflit)

| Fichier | Rôle |
|---|---|
| `src/backend/dssn_docs/` | application Django des ajouts DSSN |
| `src/backend/dssn_docs/settings.py` | reprend chaque configuration d'origine (`impress.settings`) et ajoute `dssn_docs` à `INSTALLED_APPS` |
| `src/backend/dssn_docs/admin.py`, `reglages.py`, `templates/` | page admin « Paramètres de Docs › Réglages de l'instance » (lecture seule, secrets masqués) |
| `src/backend/dssn_docs/migrations/0001_initial.py` | modèle non géré `Reglage` : aucune table, seulement la permission `view_reglage` |
| `src/backend/dssn_docs/langues.py` | langues du menu « Traduire » de l'IA : 14 langues de Django conservées + wolof ajouté ; 85 retirées, gardées en commentaire |
| `src/backend/dssn_docs/urls.py` | routes `api/v1.0/dssn/…` + URL d'origine (`impress.urls`), relues à chaque accès (et non copiées à l'import) pour suivre le rechargement fait par les tests officiels ; activé par `ROOT_URLCONF` dans `dssn_docs/settings.py` |
| `src/backend/dssn_docs/dictee.py`, `views.py`, `serializers.py`, `throttling.py` | dictée vocale : contrôle de l'audio (sérialiseur DRF), quotas en minutes d'audio, débit par agent (`UserRateThrottle`), transcription (voir `dssn/DICTEE.md`) |
| `src/backend/dssn_docs/tests/` | 99 tests (dont 60 pour la dictée), `conftest.py` |
| `src/frontend/apps/impress/src/features/dssn/dictee/` | enregistreur de dictée : découpage aux pauses (`decoupeur.ts`, 19 tests vitest dans `__tests__/`), micro, bloc + panneau repris des composants de Docs/BlockNote, placement, traductions (`i18n.ts`), menu « / » |
| `src/frontend/apps/impress/src/features/dssn/page-garde/` | page de garde officielle : blocs de zones en texte riche, drapeau/logo, titre du document en ligne, protection au clavier et au collage, menu « / », exports PDF/Word/ODT, 68 tests vitest (voir `dssn/PAGE-DE-GARDE.md`) |
| `src/frontend/apps/impress/src/features/dssn/sommaire/` | sommaire automatique : bloc, menu « / », exports, 12 tests vitest (voir `dssn/PAGE-DE-GARDE.md`, section 6) |
| `src/frontend/apps/impress/src/features/dssn/traductions.ts` | ajout des textes DSSN aux traductions de Docs ; page de garde, sommaire et numérotation en français, allemand, néerlandais et espagnol (dictée : français), 7 tests |
| `src/frontend/apps/impress/src/features/dssn/theme/` | couleurs et images du thème `dssn`, 19 tests vitest (voir `dssn/THEME.md`) |
| `src/frontend/apps/impress/public/assets/dssn/` | icône de Docs et son animation en vert |
| `src/backend/dssn_docs/theme.json` | configuration d'apparence (icônes), 2 tests |
| `dssn/outils/illustration_accueil.py` | refait l'illustration de l'accueil à partir de celle de Docs |
| `src/frontend/apps/impress/src/features/dssn/numerotation/` | numérotation des pages exportées, 14 tests vitest (voir `dssn/PAGE-DE-GARDE.md`, section 7) |
| `src/frontend/servers/y-provider/src/blockSpecs/PageDeGarde.ts` | même schéma de page de garde côté serveur de collaboration |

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
| 2026-12-20 | page de garde officielle (modèle ministère) : menu « / » « Modèles officiels », zones en texte riche, titre du document toujours à jour, logo, exports PDF/Word/ODT |
| 2026-12-21 | page de garde : image facultative à gauche de la date ; drapeau, logo, image, filets et cadre du titre redimensionnables par poignées |
| 2026-12-21 | page de garde : robustesse (clavier, collage, valeurs invalides, adresses d'images, exports HTML et Markdown, pannes d'envoi, commentaires sur le titre) |
| 2026-12-21 | sommaire automatique après la page de garde ou par `/sommaire` |
| 2026-12-21 | numérotation des pages dans les exports PDF, Word et ODT |
| 2026-12-21 | thème de couleurs `dssn` (vert Sénégal), activé par `FRONTEND_THEME` |
| 2026-12-21 | icône de Docs, icônes de documents et illustration de l'accueil en vert |
| 2026-12-22 | guide `dssn/apprendre/` (16 chapitres) ; scripts `api.sh` et `tests-backend.sh` |
| 2026-12-22 | `dssn_docs/urls.py` : URL d'origine relues à chaque accès (49 tests officiels de l'API externe échouaient) |
