# 7. L'interface et l'éditeur

**Objectif :** lire le code de l'interface, savoir où se trouve chaque partie de
l'écran, et modifier en voyant le résultat tout de suite.

Règles officielles : [`AGENTS.md`](../../AGENTS.md), sections « Frontend » et
« TypeScript/React ».

## Les briques

| Brique | Rôle | Où |
|---|---|---|
| **Next.js 16** (routeur « pages ») | les pages et leurs adresses | [`src/pages/`](../../src/frontend/apps/impress/src/pages) |
| **React** | les composants | partout dans `src/` |
| **BlockNote 0.57** | l'éditeur en blocs (au-dessus de ProseMirror et Tiptap) | [`features/docs/doc-editor/`](../../src/frontend/apps/impress/src/features/docs/doc-editor) |
| **Yjs** + `y-websocket` | la collaboration (chapitre 6) | [`useProviderStore.tsx`](../../src/frontend/apps/impress/src/features/docs/doc-management/stores/useProviderStore.tsx) |
| **TanStack React Query** | les appels à l'API et leur cache | les dossiers `api/` de chaque fonctionnalité |
| **Zustand** | l'état partagé entre composants (et entre onglets) | les dossiers `stores/` |
| **Cunningham** + `@gouvfr-lasuite/ui-components` | boutons, couleurs, thèmes | [`cunningham.ts`](../../src/frontend/apps/impress/cunningham.ts) |
| **i18next** | les traductions | [`src/i18n/`](../../src/frontend/apps/impress/src/i18n) |

En production, Next.js **exporte des fichiers statiques** (`output: 'export'` dans
[`next.config.js`](../../src/frontend/apps/impress/next.config.js)), servis par Nginx
sans Node.js. Ici, `frontend-development` lance `next dev`, qui recompile à chaque
enregistrement.

## Les pages

| Adresse | Fichier |
|---|---|
| `/` | [`pages/index.tsx`](../../src/frontend/apps/impress/src/pages/index.tsx) (renvoie vers l'accueil ou la liste) |
| `/home/` | [`pages/home/index.tsx`](../../src/frontend/apps/impress/src/pages/home/index.tsx) (accueil avant connexion) |
| `/docs/` | [`pages/docs/index.tsx`](../../src/frontend/apps/impress/src/pages/docs/index.tsx) (liste) |
| `/docs/<id>/` | [`pages/docs/[id]/index.tsx`](../../src/frontend/apps/impress/src/pages/docs/%5Bid%5D/index.tsx) (un document) |
| `/docs/new/` | [`pages/docs/new/index.tsx`](../../src/frontend/apps/impress/src/pages/docs/new/index.tsx) (création) |
| `/offline/`, `/401`, `/404`, `/500` | pages d'erreur et hors ligne |

## Les fonctionnalités

Le code est rangé par fonctionnalité dans
[`src/features/`](../../src/frontend/apps/impress/src/features). Pour les documents,
dans `features/docs/` :

| Dossier | Partie de l'écran |
|---|---|
| `doc-editor/` | l'éditeur : schéma des blocs, menu « / », barre d'outils, IA, blocs maison |
| `doc-header/` | le titre, le menu « … », le bouton « Partagé » |
| `doc-share/` | la fenêtre de partage (chapitre 5) |
| `doc-management/` | chargement du document, connexion à yhub, hors ligne |
| `doc-versioning/` | l'historique des versions |
| `doc-comments/` | les commentaires |
| `doc-export/` | les exports PDF, Word, ODT, HTML, Markdown (chapitre 9) |
| `doc-tree/` | l'arbre des sous-pages, à gauche |
| `docs-grid/` | la liste des documents |
| `doc-search/`, `doc-find-replace/` | recherche, rechercher et remplacer |
| `doc-presenter/` | le mode présentation (diapositives séparées par `---`) |
| `doc-table-content/` | la table des matières à droite |

Ailleurs : `features/auth/` (connexion), `header/`, `left-panel/`, `footer/`,
`home/`, `language/`, `service-worker/` (hors ligne), et **`dssn/`**, nos ajouts
(chapitre 11).

## L'éditeur

[`BlockNoteEditor.tsx`](../../src/frontend/apps/impress/src/features/docs/doc-editor/components/BlockNoteEditor.tsx)
assemble l'éditeur :

- le **schéma** (ligne 103) : la liste des types de blocs permis. Docs ajoute aux
  blocs de BlockNote ses blocs maison (encadré, code, PDF, sous-pages…), dans
  [`custom-blocks/`](../../src/frontend/apps/impress/src/features/docs/doc-editor/components/custom-blocks) ;
  nous y ajoutons ceux de la page de garde (lignes 115 et 123, marquées `// DSSN`) ;
- l'éditeur lui-même, branché sur Yjs
  ([`useCreateBlockNote`](../../src/frontend/apps/impress/src/features/docs/doc-editor/components/BlockNoteEditor.tsx#L211)) :
  le contenu vit dans le fragment `document-store` du document Yjs ;
- le menu « / »
  ([`BlockNoteSuggestionMenu.tsx`](../../src/frontend/apps/impress/src/features/docs/doc-editor/components/BlockNoteSuggestionMenu.tsx)),
  où nous ajoutons « Dictée vocale » et « Modèles officiels ».

**Un type de bloc ajouté doit l'être à trois endroits** : le schéma de l'éditeur, le
schéma du convertisseur
([`y-provider/src/blockSpecs/index.ts`](../../src/frontend/servers/y-provider/src/blockSpecs/index.ts)),
et chaque export (`mappingPDF.ts`, `mappingDocx.tsx`, `mappingODT.ts`). Sinon, le
document s'affiche, mais son export ou sa conversion échoue.

## Parler à l'API

Tous les appels passent par
[`fetchAPI`](../../src/frontend/apps/impress/src/api/fetchApi.ts#L8), qui ajoute
l'adresse du backend, le cookie et le jeton CSRF, et transforme les erreurs en
`APIError`. Chaque fonctionnalité a ses petits « hooks » React Query
(`useDoc`, `useCreateDoc`…) dans son dossier `api/`.

Les réglages du serveur arrivent par `GET /api/v1.0/config/`
([`ConfigProvider.tsx`](../../src/frontend/apps/impress/src/core/config/ConfigProvider.tsx)) :
thème (`FRONTEND_THEME`), CSS et JavaScript ajoutés (`FRONTEND_CSS_URL`,
`FRONTEND_JS_URL`, lignes 142 à 148), IA activée ou non, adresse de yhub. On change
donc beaucoup de choses **sans reconstruire l'interface**, en changeant un réglage du
backend ([`customization.md`](../../documentation/customization.md)).

## Les traductions

Le code écrit les textes en anglais, avec une description pour les traducteurs :
`t('Version history', { description: '…' })`. Les traductions viennent de Crowdin,
dans `src/i18n/translations.json`. **Ne jamais modifier ce fichier à la main** : il est
remplacé à chaque version.

Pour nos textes, [`features/dssn/traductions.ts`](../../src/frontend/apps/impress/src/features/dssn/traductions.ts)
ajoute des traductions au démarrage, avec le mécanisme de Docs, sans toucher au
fichier. Pour changer un texte de Docs sans toucher au code (par exemple « Docs »
→ un autre nom), le fichier de personnalisation du thème a une section
`translations` ([`customization.md`](../../documentation/customization.md), « Custom
Translations »).

## Exercice : modifier et voir tout de suite

Vérifié le 22/12/2026 : la modification est apparue en **11 secondes**, sans rien
relancer.

1. Ouvrez http://localhost:3000/page-inexistante/ : « Erreur 404 ».
2. Dans [`pages/404.tsx`](../../src/frontend/apps/impress/src/pages/404.tsx), juste
   après le bloc `t('Error 404', …)})}`, ajoutez `{' — essai'}`.
3. Enregistrez, attendez la ligne `✓ Compiled` dans
   `docker compose logs -f frontend-development`, puis rechargez la page :
   « Erreur 404 — essai ».
4. **Remettez le fichier d'origine :**
   `git checkout -- src/frontend/apps/impress/src/pages/404.tsx`.

La première compilation d'une page peut prendre plus d'une minute (Next.js compile à
la demande). Le cache est dans le volume `docs_next-cache` (la clé exFAT refuse les
liens symboliques dont il a besoin, `compose.override.yml`).

## Lancer les outils de l'interface

`yarn` n'est pas installé sur l'ordinateur : tout passe par le conteneur qui tourne
([`AGENTS.md`](../../AGENTS.md), « Without yarn on the host ») :

```bash
docker compose exec -T frontend-development yarn vitest run src/features/dssn   # nos tests
docker compose exec -T frontend-development yarn lint                           # TypeScript + ESLint
```

## Ce qu'il faut retenir

- Pages dans `src/pages/`, fonctionnalités dans `src/features/`, nos ajouts dans
  `src/features/dssn/`.
- Un bloc ajouté se déclare à trois endroits : éditeur, convertisseur, exports.
- Beaucoup de choses se règlent par `/api/v1.0/config/`, sans reconstruire.
- Ne jamais toucher `translations.json`.
