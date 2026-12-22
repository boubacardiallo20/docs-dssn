# Maîtriser Docs, étape par étape

Ce guide apprend à lire, faire tourner, modifier et exploiter Docs, l'éditeur
collaboratif de La Suite numérique, dans notre version adaptée au Design System du
Sénégal (DSSN). Il part de la documentation officielle (dossier
[`documentation/`](../../documentation), en anglais), vérifiée sur le code de la
version **v6.2.0**. Il y ajoute ce qu'elle ne dit pas pour notre installation : nos
ports, nos commandes, Albert, nos ajouts (dictée, page de garde, thème…), les pièges
rencontrés ici et des exercices à faire sur cet ordinateur.

Chaque exercice a été essayé le 22/12/2026, avec Docs lancé, sur des documents de
test créés puis effacés. Les numéros de ligne cités valent pour v6.2.0 + branche
`dssn`. Après une mise à jour, s'ils ne tombent plus juste, chercher le nom de la
fonction.

La méthode est celle des guides de Meet, Dictaphone, Conversations et de la
passerelle (`../../../<projet>/dssn/apprendre/`).

> **Avant tout : ne lancez jamais `make bootstrap`, `make demo` ni `make resetdb`.**
> Ces commandes officielles vident la base de données. Vos documents seraient
> perdus. Le chapitre 2 donne les commandes sûres.

## Le parcours

| Étape | Chapitre | Vous saurez… |
|---|---|---|
| 1 | [Vue d'ensemble](01-vue-d-ensemble.md) | à quoi sert chacun des 16 programmes, et où est son code |
| 2 | [Lancer et observer](02-lancer-et-observer.md) | démarrer, arrêter, lire les messages, ouvrir chaque console |
| 3 | [Le parcours d'un document](03-le-parcours-d-un-document.md) | suivre un document de sa création à son enregistrement |
| 4 | [Le serveur Django](04-le-serveur-django.md) | lire le code du backend : réglages, données, API, tâches |
| 5 | [Droits et partage](05-droits-et-partage.md) | qui peut lire, commenter, modifier, partager, et pourquoi |
| 6 | [La collaboration en direct](06-la-collaboration-en-direct.md) | comment yhub fait écrire plusieurs personnes à la fois |
| 7 | [L'interface et l'éditeur](07-l-interface-et-l-editeur.md) | lire le code Next.js et BlockNote, et le modifier en direct |
| 8 | [Images et pièces jointes](08-images-et-pieces-jointes.md) | où vont les fichiers, et comment leur accès est contrôlé |
| 9 | [Import, export et conversion](09-import-export-et-conversion.md) | Markdown, Word, PDF, ODT : qui convertit quoi |
| 10 | [L'IA](10-l-ia.md) | les actions d'IA, Albert, les limites |
| 11 | [Nos ajouts DSSN](11-nos-ajouts-dssn.md) | comment nos ajouts se branchent sans casser l'original |
| 12 | [Connexion, comptes et API externe](12-connexion-comptes-et-api-externe.md) | Keycloak, sessions, courriels, le lien avec Conversations |
| 13 | [Où vont les données](13-ou-vont-les-donnees.md) | ce qui est gardé, où, combien de temps ; sauvegarder |
| 14 | [Les tests](14-tests.md) | lancer chaque famille de tests sans rien casser |
| 15 | [Modifier sans casser](15-modifier-sans-casser.md) | changer Docs et suivre les nouvelles versions |
| 16 | [Dépannage](16-depannage.md) | trouver la cause d'une panne |

Les chapitres 1 à 3 sont la base. Ensuite, chaque chapitre se lit seul.

## Avant de commencer

Docs tourne déjà sur cet ordinateur. Pour vérifier :

```bash
cd /media/impact01/KINGSTON1/RESEARCH/DOCS_DSSN/docs
docker compose ps --format '{{.Service}}\t{{.Status}}'
```

Adresses : http://localhost:3000 (compte `impress` / `impress`), administration
http://localhost:8071/admin (`admin@example.com` / `admin`, en navigation privée :
chapitre 2).

Les exercices utilisent l'outil [`dssn/bin/api.sh`](../bin/api.sh), écrit pour ce
guide. Il se connecte avec un **compte de test** (`webkit`, `chromium` ou `firefox`)
et appelle l'API comme le navigateur. Votre compte `impress` n'est jamais utilisé :
les exercices ne touchent pas à vos documents.

```bash
bash dssn/bin/api.sh connexion webkit     # ouvre une session « E2E Webkit »
bash dssn/bin/api.sh get /users/me/       # qui suis-je ?
```

Chaque exercice dit ce qu'il crée et comment l'effacer.

## Lire la documentation officielle

| Page officielle | Sujet | Chapitre ici |
|---|---|---|
| [`architecture.md`](../../documentation/architecture.md) | les programmes, leurs échanges, les schémas (la meilleure page) | 1, 3, 6, 8 |
| [`installation/compose.md`](../../documentation/installation/compose.md), [`installation/README.md`](../../documentation/installation/README.md) | installer avec Docker | 2 |
| [`env.md`](../../documentation/env.md) | tous les réglages (338 lignes) | 4 |
| [`collaboration.md`](../../documentation/collaboration.md) | yhub, hors ligne, versions, curseurs | 6 |
| [`s3.md`](../../documentation/s3.md) | stockage des fichiers | 8 |
| [`format_conversion.md`](../../documentation/format_conversion.md) | y-provider et Docspec | 9 |
| [`customization.md`](../../documentation/customization.md), [`languages-configuration.md`](../../documentation/languages-configuration.md) | apparence, langues | 7, 11 |
| [`resource_server.md`](../../documentation/resource_server.md), [`user_account_reconciliation.md`](../../documentation/user_account_reconciliation.md) | API externe, fusion de comptes | 12 |
| [`search.md`](../../documentation/search.md) | recherche plein texte (Find) | 13 |
| [`system-requirements.md`](../../documentation/system-requirements.md), [`metrics.md`](../../documentation/metrics.md), [`load-testing.md`](../../documentation/load-testing.md) | production, mesures | 13, 16 |
| [`release.md`](../../documentation/release.md), [`../../UPGRADE.md`](../../UPGRADE.md) | versions et mises à jour | 15 |
| [`troubleshoot.md`](../../documentation/troubleshoot.md) | dépannage (surtout Windows) | 16 |
| [`../../src/yhub-server/README.md`](../../src/yhub-server/README.md) | le serveur de collaboration (1 118 lignes) | 6 |
| [`../../AGENTS.md`](../../AGENTS.md) | règles du code, commandes (la meilleure page pour coder) | 4, 7, 14 |

Nos notes, à côté de ce guide, restent la référence pour chaque ajout :
[`IA.md`](../IA.md), [`DICTEE.md`](../DICTEE.md),
[`PAGE-DE-GARDE.md`](../PAGE-DE-GARDE.md), [`THEME.md`](../THEME.md),
[`INFRA.md`](../INFRA.md), [`MODIFS.md`](../MODIFS.md). Le guide y renvoie au lieu de
les répéter.

Ce que la documentation officielle ne couvre pas, et que ce guide traite : notre
installation et ses ports, les pièges qui effacent des données, la purge qui
n'existe pas, les licences GPL et AGPL de certaines parties, nos ajouts, les tests
sans rien installer sur l'ordinateur, et les pannes vues ici.

## Petit lexique

| Mot | Sens |
|---|---|
| serveur, *backend* | le programme Django : comptes, documents, droits ; il décide qui peut faire quoi |
| interface, *frontend* | le programme Next.js affiché dans le navigateur |
| éditeur | la zone où l'on écrit ; ici BlockNote |
| bloc | un élément du document : paragraphe, titre, image, tableau… |
| Yjs | la technique qui fusionne les frappes de plusieurs personnes sans conflit |
| yhub | le serveur de collaboration : il garde le texte des documents |
| *websocket* | une connexion qui reste ouverte, pour envoyer et recevoir en continu |
| accès, *access* | le rôle d'une personne sur un document : lecteur, commentateur, éditeur, administrateur, propriétaire |
| lien, *link reach* | qui peut ouvrir le document avec son adresse : personne d'autre, les connectés, tout le monde |
| capacités, *abilities* | la liste de ce qu'une personne peut faire sur un document, calculée par le backend |
| arbre | un document et ses sous-pages ; les droits descendent de la racine |
| S3, MinIO | le stockage des fichiers (images, pièces jointes) |
| OIDC, Keycloak | la connexion des personnes ; Keycloak est le serveur de comptes de test |
| Celery | les tâches de fond (courriels, cascades) |
| JWT | un jeton signé, de courte durée, que les programmes s'échangent pour se faire confiance |
| *upstream* | le dépôt officiel suitenumerique/docs |
