# 1. Vue d'ensemble

**Objectif :** savoir à quoi sert chaque programme de Docs, où est son code, et quelle
est la règle qui organise le tout.

## La règle

La documentation officielle la résume en une phrase
([`architecture.md`](../../documentation/architecture.md), début) :

> Django décide qui a le droit de faire quoi ; le serveur de collaboration (yhub)
> détient ce que dit le document.

Tout le reste en découle :

- le **backend Django** connaît les documents (titre, arbre, droits, pièces jointes),
  mais **pas leur texte** ;
- **yhub** connaît le texte, mais ne décide d'aucun droit : il demande au backend à
  chaque connexion ;
- les autres programmes sont soit des clients de ces deux-là, soit des convertisseurs
  qui ne gardent rien.

Depuis la version 6, le texte n'est plus du tout dans la base de Django. Le champ
`Document.content` a disparu ; un ancien document est migré vers yhub à sa première
ouverture ([`UPGRADE.md`](../../UPGRADE.md)).

## Les programmes de notre installation

Docker en lance 15, plus `createbuckets` qui prépare MinIO puis s'arrête. Les noms
sont ceux de [`compose.yml`](../../compose.yml).

| Programme (service) | Rôle | Port sur l'ordinateur | Code ou image |
|---|---|---|---|
| `frontend-development` | l'interface, en mode développement (Next.js) | **3000** | `src/frontend/apps/impress/` |
| `app-dev` | le backend Django : API, administration | **8071** | `src/backend/` |
| `celery-dev` | tâches de fond : courriels, cascades vers yhub, indexation | — | `src/backend/` (même image) |
| `yhub` | collaboration en direct : websocket, enregistrement du texte | 3002 | `src/yhub-server/` |
| `yhub-valkey` | file des frappes pas encore enregistrées (Valkey, un Redis libre) | — | image `valkey` |
| `yhub-postgres` | base de yhub : le **texte** des documents | — | image `postgres:16-alpine` |
| `postgresql` | base de Django : documents, comptes, droits | 15432 | image `postgres:16` |
| `redis` | sessions, cache, file de Celery | — | image `redis:5` |
| `minio` | stockage des fichiers (compatible S3) ; console sur 9001 | 9000, 9001 | image `pgsty/silo` |
| `createbuckets` | crée les seaux `impress-media-storage` et `yhub-storage`, puis s'arrête | — | image `pgsty/mc` |
| `y-provider-development-converter` | convertit Yjs ↔ Markdown, HTML, JSON | — | `src/frontend/servers/y-provider/` |
| `docspec` | importe les fichiers `.docx` | 4000 | image `ghcr.io/docspec/api:1.21.4` |
| `keycloak` | serveur de comptes de développement (OIDC) | 8080 | image Keycloak 26.3 + [`docker/auth/realm.json`](../../docker/auth/realm.json) |
| `kc_postgresql` | base de Keycloak | **5434** (5433 est pris ici) | image `postgres` |
| `nginx` | porte d'entrée de Keycloak (8083) et contrôle d'accès aux fichiers `/media/` | **8083** | [`docker/files/etc/nginx/conf.d/default.conf`](../../docker/files/etc/nginx/conf.d/default.conf) |
| `mailcatcher` | attrape les courriels au lieu de les envoyer | 1081 | image `sj26/mailcatcher` |

Trois services de `compose.yml` ne sont pas lancés : `nginx-frontend` (interface déjà
construite, comme en production), `crowdin` (traductions) et `node` (outils).

> **Ports ouverts au réseau.** Tous ces ports écoutent sur `0.0.0.0`, donc sur le
> réseau local, et pas seulement sur cet ordinateur. Postgres (`dinum` / `pass`),
> Keycloak (`admin` / `admin`) et MinIO (`impress` / `password`) sont joignables avec
> leurs mots de passe de test, et Docspec n'a aucun mot de passe. C'est le réglage
> officiel de développement. Meet, lui, a été réglé sur `127.0.0.1`. Pour faire de
> même ici, il faudrait ajouter les ports dans `compose.override.yml` puis recréer
> les conteneurs (chapitre 2). Ne pas brancher cet ordinateur sur un réseau public
> tant que ce n'est pas fait.

## Le schéma

```mermaid
flowchart LR
  NAV["Navigateur<br/>:3000"] -->|pages| FRONT["frontend-development<br/>Next.js"]
  NAV -->|"API /api/v1.0/ (cookie)"| BACK["app-dev<br/>Django :8071"]
  NAV <-->|"websocket"| YHUB["yhub :3002"]
  NAV -->|"/media/ (cookie)"| NGINX["nginx :8083"]
  NAV -.->|connexion| KC["keycloak<br/>(via nginx :8083)"]
  NGINX -->|"auth_request"| BACK
  NGINX --> MINIO[("minio<br/>fichiers")]
  YHUB -->|"qui ? quels droits ?"| BACK
  BACK -->|"lire, créer, effacer le texte"| YHUB
  YHUB --> VALKEY[("yhub-valkey")] --> YHUB
  YHUB --> YPG[("yhub-postgres<br/>texte")]
  BACK --> PG[("postgresql<br/>documents, droits")]
  BACK --> REDIS[("redis")] --> CEL["celery-dev"]
  CEL --> MAIL["mailcatcher :1081"]
  CEL --> YHUB
  BACK --> CONV["y-provider<br/>conversions"]
  BACK --> DOCSPEC["docspec<br/>.docx"]
  BACK --> MINIO
  BACK -.->|"IA"| ALBERT["Albert<br/>(internet)"]
```

Le schéma officiel, plus complet (production, recherche, antivirus), est dans
[`architecture.md`](../../documentation/architecture.md), section « Global service
map ».

## Le code, dossier par dossier

| Dossier | Contenu | Langage | Chapitre |
|---|---|---|---|
| [`src/backend/core/`](../../src/backend/core) | modèles, API, droits, services, tâches | Python (Django 5.2, Python 3.14) | 4, 5 |
| [`src/backend/impress/`](../../src/backend/impress) | réglages (`settings.py`, 1 936 lignes), adresses, Celery | Python | 4 |
| [`src/backend/dssn_docs/`](../../src/backend/dssn_docs) | **nos ajouts** côté serveur | Python | 11 |
| [`src/frontend/apps/impress/`](../../src/frontend/apps/impress) | l'interface (Next.js 16, BlockNote 0.57) | TypeScript | 7 |
| [`src/frontend/apps/impress/src/features/dssn/`](../../src/frontend/apps/impress/src/features/dssn) | **nos ajouts** côté interface | TypeScript | 11 |
| [`src/frontend/servers/y-provider/`](../../src/frontend/servers/y-provider) | le convertisseur | TypeScript (Express) | 9 |
| [`src/yhub-server/`](../../src/yhub-server) | le serveur de collaboration (une fine couche autour de `@y/hub` 0.11) | TypeScript | 6 |
| [`src/frontend/apps/e2e/`](../../src/frontend/apps/e2e) | tests de bout en bout (Playwright) | TypeScript | 14 |
| [`src/mail/`](../../src/mail) | gabarits des courriels (MJML) | MJML | 12 |
| [`src/helm/`](../../src/helm) | déploiement Kubernetes | YAML | 13 |
| [`documentation/`](../../documentation) | documentation officielle | Markdown | tous |
| [`dssn/`](..) | nos notes, nos scripts, ce guide | Markdown, Bash | tous |

## Les licences

Docs est sous licence **MIT** ([`LICENSE`](../../LICENSE)) : on peut l'utiliser, le
modifier et le revendre. Deux parties ne le sont pas :

| Partie | Licence | Conséquence |
|---|---|---|
| `src/yhub-server/`, qui charge `@y/hub` | **AGPL-3.0** ([`src/yhub-server/LICENSE`](../../src/yhub-server/LICENSE)) | toute modification de ce dossier doit être publiée sous AGPL si le serveur est utilisé par d'autres, même par le réseau. Le reste de Docs n'est pas touché : il ne parle à yhub que par le réseau. |
| les paquets BlockNote « XL » : export PDF, Word, ODT, IA BlockNote, colonnes multiples | **GPL-3.0** (ou licence payante de BlockNote) | ils ne sont inclus que si l'interface est construite avec `PUBLISH_AS_MIT=false`, ce qui est notre cas (`compose.yml`, ligne 189). Une interface ainsi construite et distribuée doit respecter la GPL. |

Conséquence pour nous : la page de garde, le sommaire et la numérotation passent par
l'export de BlockNote. Ils vivent donc dans la partie GPL. Notre fork est public, ce
qui va dans le sens de la GPL. Mais un déploiement de production doit trancher : GPL
assumée, licence commerciale de BlockNote, ou image `PUBLISH_AS_MIT=true` sans
exports. Le README officiel le signale (section « Warning » sur les XL packages).
Vous gérez les licences ; ce guide les note seulement.

Albert, le modèle d'IA, est un service de l'État français, réservé à ses agents
([`IA.md`](../IA.md), section 2). La police Marianne et le logo de la République
française sont réservés à l'État français ([`ETUDE.md`](../ETUDE.md), section 5).

## Vérifier vous-même

```bash
cd /media/impact01/KINGSTON1/RESEARCH/DOCS_DSSN/docs
docker compose ps --format '{{.Service}}\t{{.State}}'   # 15 « running », createbuckets « exited »
curl -s localhost:8071/api/v1.0/config/ | python3 -m json.tool | grep -E 'RELEASE|THEME|COLLABORATION_WS'
```

Réponse attendue : `"FRONTEND_THEME": "dssn"`, l'adresse du websocket
`ws://localhost:3002/collaboration/ws/v1/docs` et `"RELEASE_VERSION": "6.2.0"`.

## Ce qu'il faut retenir

- Deux maîtres : Django pour les droits, yhub pour le texte. Aucun ne fait le travail
  de l'autre.
- Trois bases : `postgresql` (Django), `yhub-postgres` (texte), MinIO (fichiers).
  Redis et Valkey ne gardent que du passager.
- Le code officiel est dans `src/`, le nôtre dans `src/backend/dssn_docs/`,
  `src/frontend/apps/impress/src/features/dssn/` et `dssn/`.
- MIT, sauf yhub (AGPL) et les exports (GPL).
