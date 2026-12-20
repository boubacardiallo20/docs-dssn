# Étude de Docs et plan d'adaptation DSSN

Version étudiée : **v6.2.0** (décembre 2026). Licence MIT (DINUM).

## 1. Ce qu'est Docs

Éditeur de documents collaboratif en temps réel (type Notion / Google Docs),
développé par la DINUM (France) et ZenDiS (Allemagne) pour La Suite numérique.

| Service | Technologie | Rôle |
|---|---|---|
| Frontend | Next.js 16, React, BlockNote 0.57, export statique servi par Nginx | interface |
| Backend | Django + Django REST Framework | documents, utilisateurs, droits, pièces jointes |
| Celery | Celery + Redis | tâches de fond (mails, recherche…) |
| yhub (serveur + worker) | `@y/hub` (Node), Valkey, PostgreSQL dédié | contenu vivant des documents (Yjs) |
| y-provider | Express + BlockNote server-util | conversions Yjs ↔ Markdown / HTML / JSON |
| Docspec | image externe | import .docx |
| Stockage | PostgreSQL, Redis, S3 (MinIO en dev) | données |
| Authentification | OIDC (Keycloak en dev) | connexion |

Règle d'architecture : *Django décide qui a le droit de faire quoi ; yhub
détient ce que dit le document.* Les services s'authentifient entre eux par
JWT RS256 de courte durée. Détails : `documentation/architecture.md`.

Arborescence utile :

- `src/backend/` : Django (`core/` = modèles, API ; `impress/settings.py`)
- `src/frontend/apps/impress/` : application Next.js
- `src/frontend/servers/` : y-provider ; `src/yhub-server/` : collaboration
- `src/mail/` : gabarits des courriels (MJML)
- `src/helm/`, `compose.yml`, `Makefile` : déploiement et dev local

## 2. Les points de personnalisation déjà prévus

Docs est conçu pour être réhabillé sans fork. Quatre niveaux, du plus
léger au plus profond :

1. **Fichier de personnalisation JSON** (`THEME_CUSTOMIZATION_FILE_PATH`,
   défaut `src/backend/impress/configuration/theme/default.json`, exemple
   complet `src/helm/env.d/dev/configuration/theme/demo.json`) : icône du
   header, pied de page (logo, liens, mentions légales, licence par langue),
   traductions surchargées (« Docs » → autre nom), la Gaufre (grille des
   services). Lu par le backend, servi via l'API `config/`.
2. **`FRONTEND_CSS_URL`** : feuille CSS chargée à l'exécution
   (`core/config/ConfigProvider.tsx`). Aucune recompilation.
3. **`FRONTEND_JS_URL`** : script injecté à l'exécution.
4. **`FRONTEND_THEME`** : choix d'un thème de jetons Cunningham déclaré dans
   `src/frontend/apps/impress/cunningham.ts`. Deux thèmes existent :
   `default` (marque blanche, police Inter) et **`dsfr`** (DSFR, police
   Marianne). Ajouter un thème `dssn` demande une recompilation et la
   modification de ce fichier d'origine.

Les jetons Cunningham sont générés dans `src/cunningham/cunningham-tokens.*`
et appliqués par `useCunninghamTheme.tsx`. Les couleurs de base viennent de
`@gouvfr-lasuite/ui-components` (`dsfrGlobals`, `whiteLabelGlobals`).

## 3. Correspondance DSFR → DSSN

Le DSSN est une déclinaison du DSFR (préfixe CSS `sen-` au lieu de `fr-`).
Son calque `dist/dssn-senegal.css` remplace les bleus et rouges français :

| Jeton DSFR | DSSN clair | DSSN sombre |
|---|---|---|
| bleu France principal (`blue-france-sun-113-625`) | vert `#00853F` | `#4CB87A` |
| survol / actif | `#005C2B` / `#00451F` | `#69C990` / `#8AD9AA` |
| fonds clairs (`925-125`, `950-100`, `975-75`) | `#E8F6EE`, `#D8F0E2`, `#F3FBF6` | `#123A25`, `#16452C`, `#0B2317` |
| rouge Marianne | rouge `#E31B23` (survol `#B01219`) | |
| (nouveau) or | `#FDEF42` (survol `#E5C800`) | |

Éléments d'identité disponibles dans le DSSN : drapeau
(`artwork/senegal-flag.svg`), bloc-marque `sen-brand-block` (titre + devise),
favicons, pictogrammes, données géographiques des régions.

## 4. Plan d'adaptation

On part du thème `dsfr` de Docs, le plus proche du DSSN, et on le
« sénégalise ».

| Étape | Contenu | Fichiers d'origine touchés |
|---|---|---|
| 0 | Faire tourner Docs v6.2.0 tel quel en local (`make bootstrap`, Docker) avec `FRONTEND_THEME=dsfr` | aucun |
| 1 | `dssn/theme/dssn.json` : nom du service, footer sénégalais, mentions, liens, Gaufre | aucun |
| 2 | `dssn/theme/dssn.css` via `FRONTEND_CSS_URL` : variables couleur, drapeau, bloc-marque | aucun |
| 3 | Logos et favicons DSSN dans `dssn/assets/`, servis à côté du CSS | aucun |
| 4 | Thème Cunningham `dssn` (couleurs dans les jetons, mode sombre) | `cunningham.ts` (ajout d'un bloc) |
| 5 | Gabarits de courriels aux couleurs DSSN | `src/mail/` (à évaluer) |
| 6 | Traductions : wolof ? (Docs utilise Crowdin, `crowdin/`) | à évaluer |

Les étapes 1 à 3 ne modifient aucun fichier d'origine : les mises à jour
officielles passeront sans conflit. L'étape 4 sera la seule modification de
code tant qu'on peut l'éviter ailleurs.

## 5. Points de vigilance

- **Police Marianne** : le DSSN embarque les fichiers Marianne du DSFR. Cette
  police est réservée aux sites de l'État français ; pour un service
  sénégalais il faudra une autre police (à décider). Même remarque pour le
  logo « République française » (`public/assets/logo-gouv.*`) à ne pas
  afficher.
- **Licence DSSN** : aucun fichier LICENSE dans le dossier DSSN, à préciser.
- **Disque** : la clé KINGSTON est en exFAT et presque pleine (43 Go libres
  le 20/12/2026). Le dépôt fait 1,2 Go sur la clé. Les `node_modules`
  (plusieurs Go) et les images Docker iront de préférence sur le disque
  système.
- **Suivi** : Docs sort une version mineure environ toutes les 2 à 4 semaines ;
  lire `UPGRADE.md` et `CHANGELOG.md` avant chaque fusion.

## 6. Installation locale (20/12/2026)

`make bootstrap` fonctionne, avec des contournements dus à la clé exFAT
(pas de liens symboliques), sans modifier de fichier suivi :

- gabarits de courriels : `docker compose run --rm --user root -v /app/src/mail/node_modules -w /app/src/mail node sh -c "yarn install && yarn build"` ;
- cache Next.js `.next` et port Keycloak-postgres (5433 pris par un autre
  projet → 5434) : dans `compose.override.yml` (local, ignoré par git) ;
- `make demo` attend une confirmation : `make resetdb FLUSH_ARGS=--no-input`
  puis `docker compose run --rm app-dev python manage.py create_demo`.

Accès : http://localhost:3000 (impress / impress), admin
http://localhost:8071/admin (admin@example.com / admin) — **ouvrir l'admin
en navigation privée** : la session est partagée sur `localhost`, se
connecter à l'admin déconnecte de Docs.

**Après tout redémarrage du backend** (`up --force-recreate app-dev`),
redémarrer aussi Nginx : `docker compose restart nginx`. Le Nginx de dev
résout l'adresse de `app-dev` une seule fois, au démarrage ; sinon
l'affichage des images et pièces jointes échoue (erreur 500, « Connection
refused » sur `media-auth`), alors que leur envoi fonctionne.

## 7. IA

Aucun fournisseur par défaut ; API compatible OpenAI (`OPENAI_SDK_*`) ou
Mistral (`MISTRAL_SDK_*`). Branché sur Albert (DINUM),
modèle `gemma-4-31b-it`, dans `common.local`. Interface « legacy » (MIT)
active, interface BlockNote (GPL) désactivée. Logs : `docker compose logs
app-dev | grep -E "ai-|albert"` ; traçage détaillé possible avec Langfuse.

## 8. Écarts relevés dans la documentation d'origine

- `documentation/installation/compose.md` utilise encore `AI_BASE_URL` /
  `AI_API_KEY` (renommés `OPENAI_SDK_*`).
- `documentation/env.md` nomme `SPECTACULAR_SETTINGS_ENABLE_DJANGO_DEPLOY_CHECK`
  et `STORAGES_STATICFILES_BACKEND`, mais le code (sans `environ_prefix`)
  lit `DJANGO_SPECTACULAR_…` et `DJANGO_STORAGES_…`.
