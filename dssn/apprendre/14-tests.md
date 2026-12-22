# 14. Les tests

**Objectif :** lancer chaque famille de tests de Docs sur cet ordinateur, sans rien
installer et sans abîmer les données du Docs en marche. Savoir lire un échec, et
savoir quels tests ne pas lancer ici.

## Les familles de tests

Docs a cinq familles de tests, une par programme, plus les nôtres. Toutes tournent
**dans les conteneurs** déjà lancés : rien à installer sur l'ordinateur.

| Famille | Outil | Où | Commande ici | Résultat du 22/12/2026 |
|---|---|---|---|---|
| ajouts DSSN, backend | pytest | `src/backend/dssn_docs/tests/` | `bash dssn/bin/tests-dssn.sh` | **99 réussis**, 1 min |
| backend complet (officiel + DSSN) | pytest | `src/backend/core/tests/`, `dssn_docs/tests/` | `bash dssn/bin/tests-backend.sh` | **3 376 réussis**, 10 échecs attendus, 1 ignoré ; 4 min |
| interface | Vitest | `src/frontend/apps/impress/src/**/__tests__/` | `docker compose exec -T frontend-development yarn vitest run` | **1 067 réussis** (136 fichiers), 1 min 45 |
| ajouts DSSN, interface | Vitest | `src/features/dssn/**/__tests__/` | même commande, suivie de `src/features/dssn` | **139 réussis** (8 fichiers), 57 s |
| yhub (collaboration) | Vitest | `src/yhub-server/__tests__/` | `docker compose exec -T yhub yarn test` | **281 réussis** (13 fichiers), 11 s |
| y-provider (conversion) | Vitest | `src/frontend/servers/y-provider/__tests__/` | `docker compose exec -T y-provider-development-converter yarn vitest run` | **41 réussis** (3 fichiers), 17 s |
| de bout en bout | Playwright | `src/frontend/apps/e2e/__tests__/` | **pas ici**, voir plus bas | non lancé |

Toutes ces commandes se lancent depuis le dossier du dépôt :

```bash
cd /media/impact01/KINGSTON1/RESEARCH/DOCS_DSSN/docs
```

L'ordre conseillé : du plus petit au plus grand. D'abord le test du fichier
touché, puis sa famille, puis tout ([`AGENTS.md`](../../AGENTS.md), ligne 249).

## Le backend

### Ce que font les tests, et ce qu'ils touchent

La commande officielle est `bin/pytest`. Chez nous, utilisez
[`dssn/bin/tests-backend.sh`](../bin/tests-backend.sh), écrit pour ce guide, pour
trois raisons :

1. **Nos réglages de développement gênent les tests officiels.** L'API externe et la
   connexion silencieuse sont allumées pour Conversations dans `common.local`
   (chapitre 12). Les tests officiels les supposent éteintes, et échouent sinon. Le
   script les éteint pour la durée des tests seulement.
2. **Nos choix DSSN font échouer 4 tests officiels, comme prévu.** Le menu
   « Traduire » n'a que 15 langues (chapitre 11) ; 4 tests officiels utilisent
   l'espagnol de Colombie ou l'afrikaans. Ils sont listés dans
   [`tests-backend-attendus.txt`](../bin/tests-backend-attendus.txt) (10 échecs en
   tout, avec leurs variantes). Le script ne signale que les **autres** échecs.
3. **Un fichier de test écrit dans notre yhub.**
   `core/tests/test_integration_yhub_migration.py` parle au yhub qui tourne, le
   nôtre, et y laissait 3 textes sans document à chaque passage. Le script l'écarte,
   même s'il est nommé dans la commande. Pour le lancer quand même :
   `DSSN_TESTS_YHUB=1 bash dssn/bin/tests-backend.sh`.

Ce que les tests touchent, et ce qu'ils ne touchent pas :

| Ressource | Effet |
|---|---|
| base `impress` | **aucun** : les tests créent une base à part, `test_impress`, dans le même Postgres, et la vident à chaque passage |
| conteneurs `postgresql` et `mailcatcher` | `docker compose run` peut les recréer ; la base `impress` est reprise (même volume anonyme, chapitre 13). Vérifié le 22/12/2026 |
| MinIO, seau `impress-media-storage` | les tests y écrivent, puis **effacent tout objet apparu pendant le passage** ([`conftest.py`](../../src/backend/conftest.py#L121)) |
| yhub | aucun effet, tant que le test d'intégration reste écarté |
| Albert | aucun appel : l'IA est simulée |

> **Attention : ne pas utiliser Docs pendant les tests backend.** Le nettoyage de
> MinIO compare le seau avant et après le passage. Une image ajoutée dans un
> document **pendant** les 4 minutes de tests est vue comme un fichier de test, et
> effacée pour de bon. Pour désactiver ce nettoyage : `DISABLE_TEST_S3_CLEANUP=1`
> (les fichiers de test restent alors dans le seau).

### Lancer

```bash
bash dssn/bin/tests-backend.sh                                  # tout, 4 min environ
bash dssn/bin/tests-backend.sh core/tests/documents/test_api_documents_retrieve.py
bash dssn/bin/tests-backend.sh 'core/tests/test_models_documents.py::test_models_documents_get_abilities_owner'
bash dssn/bin/tests-backend.sh core/tests -k trashbin           # par mot-clé
```

Résultat du 22/12/2026, suite complète (le nombre de lignes de la base `yhub` était le
même avant et après : 260) :

```
conftest INFO S3 test cleanup: snapshotted 66 pre-existing object version(s) in 'impress-media-storage'
conftest INFO S3 test cleanup: permanently deleted 92 object version(s) created during the session from 'impress-media-storage'
==== 10 failed, 3376 passed, 1 skipped, 2461 warnings in 229.91s (0:03:49) =====
Échecs attendus (choix DSSN) : 10
✅ Aucun échec inattendu.
```

### Lire un échec

Le script affiche les échecs inattendus, puis la commande pour relancer le premier
seul. Si un test échoue dans la suite mais réussit seul, il est **instable** en
parallèle (8 processus) : ce n'est pas notre code. Le 22/12/2026, un test de
recherche par trigrammes a échoué ainsi une fois, puis réussi seul.

Pour voir le détail d'un échec, relancer le test seul avec plus de messages :

```bash
docker compose run --rm -T -e DJANGO_CONFIGURATION=Test \
  -e OIDC_RESOURCE_SERVER_ENABLED=False -e FRONTEND_SILENT_LOGIN_ENABLED=False \
  app-dev pytest -p no:cacheprovider --no-cov -x --tb=long '<chemin::test>'
```

### Le style du code

```bash
docker compose exec -T app-dev sh -c "ruff check dssn_docs && ruff format --check dssn_docs && pylint dssn_docs"
docker compose exec -T frontend-development yarn eslint src/features/dssn
```

Le 22/12/2026 : ruff et pylint sans remarque (10/10), ESLint sans remarque (38 s).
La commande officielle `make lint` fait la même chose sur tout le backend.

### Nos tests à nous

[`tests-dssn.sh`](../bin/tests-dssn.sh) lance seulement `dssn_docs/tests/`, avec nos
réglages (`dssn_docs.settings`), et vérifie qu'aucune migration ne manque.
[`maj-upstream.sh`](../bin/maj-upstream.sh) le lance après chaque mise à jour
(chapitre 15). C'est le test le plus rapide pour savoir si un ajout DSSN est cassé.

## L'interface

```bash
docker compose exec -T frontend-development yarn vitest run                         # tout
docker compose exec -T frontend-development yarn vitest run src/features/dssn       # nos ajouts
docker compose exec -T frontend-development yarn vitest run src/features/dssn/sommaire/__tests__/sommaire.test.ts
```

Ces tests tournent dans un navigateur simulé (jsdom) et n'appellent pas le backend :
ils ne touchent à aucune donnée. Ils partagent le conteneur avec le serveur de
développement : pendant un passage complet, l'interface sur
http://localhost:3000 peut répondre plus lentement.

Les tests officiels de l'interface vérifient aussi une partie de nos ajouts. Exemple
réel : le test `inlineNodeCommentsSchema` exige que tout contenu en ligne de
l'éditeur soit déclaré commentable. Notre titre de page de garde a dû y être ajouté
([`MODIFS.md`](../MODIFS.md)). Lancez donc toute la famille après un ajout, pas
seulement `src/features/dssn`.

## yhub et y-provider

```bash
docker compose exec -T yhub yarn test                                   # 281 tests
docker compose exec -T y-provider-development-converter yarn vitest run # 41 tests
```

Les tests de yhub simulent `@y/hub` : ils n'écrivent ni dans la base `yhub` ni dans
Valkey ([`AGENTS.md`](../../AGENTS.md), ligne 78). Ceux d'y-provider convertissent
des documents en mémoire, avec le schéma de blocs du serveur (`docsBlockNoteSchema`,
dans `__tests__/convert.test.ts`, 28 tests). Ils vérifient les blocs officiels, pas
les nôtres (voir plus bas).

## Les tests de bout en bout : pas sur cet ordinateur

Les tests Playwright (`src/frontend/apps/e2e/`, 34 fichiers de tests) pilotent de
vrais navigateurs (Chromium, WebKit, Firefox) avec les comptes `user-e2e-chromium`,
`-webkit` et `-firefox`. C'est pour eux que ces comptes existent.

Ils ne sont **pas** lancés ici, parce que leur préparation détruit l'installation de
travail :

| Étape officielle | Ce qu'elle fait | Effet ici |
|---|---|---|
| `make bootstrap-e2e` | … puis `make demo` ([`Makefile`](../../Makefile), lignes 197 et 297) | **vide la base `impress`** (`resetdb`) et la remplit de documents de démonstration |
| `make run-e2e` | recrée le frontend en image de production sur le port 3000, et un yhub à part | remplace l'interface de développement et ses ajouts en direct |
| CI ([`e2e-tests.yml`](../../.github/workflows/e2e-tests.yml), ligne 122) | ajoute `common.e2e` à la fin de `common.local` | modifie nos réglages locaux |

Pour les lancer un jour, sans risque :

- sur une autre machine ou une machine virtuelle, avec un clone neuf du dépôt ;
- ou ici, après une sauvegarde complète (chapitre 13), Docs arrêté, dans un **autre
  clone** et avec un autre nom de projet Compose (`COMPOSE_PROJECT_NAME=docs-e2e`),
  pour que ses volumes ne soient pas ceux de Docs. Les ports étant les mêmes, Docs
  ne peut pas tourner en même temps.

La commande, une fois l'installation de test prête : `cd src/frontend && yarn
e2e:test` (Node est installé sur l'ordinateur, version 22). Ce chemin n'a pas été
essayé ici.

La CI officielle (GitHub Actions) les lance à chaque pull request vers le dépôt
officiel. Sur notre fork, les envois sur `dssn` ne déclenchent rien
([`impress.yml`](../../.github/workflows/impress.yml) : seulement `main` et les pull
requests).

## Ce que les tests ne vérifient pas

- **Les vrais appels à Albert** : l'IA est simulée partout. Le chapitre 10 donne un
  essai à la main.
- **La collaboration à plusieurs** en conditions réelles : seulement les tests de
  bout en bout, non lancés ici. Le chapitre 6 donne un essai à deux navigateurs.
- **Les exports PDF, Word et ODT** dans un vrai navigateur : les tests Vitest
  vérifient le contenu produit, pas son rendu. Ouvrir le fichier exporté reste
  nécessaire (chapitre 9).
- **Nos blocs côté y-provider** : aucun test ne vérifie que la page de garde et le
  sommaire sont déclarés dans le schéma du serveur
  ([`blockSpecs/index.ts`](../../src/frontend/servers/y-provider/src/blockSpecs/index.ts)).
  Un oubli ne se verrait qu'à l'import ou à la conversion. Un test à ajouter.
- **Les sauvegardes** : seul l'essai de restauration du chapitre 13 le fait.

## Exercice : casser un test exprès

Le meilleur moyen de croire un test est de le voir échouer.

1. Ouvrez [`src/backend/dssn_docs/langues.py`](../../src/backend/dssn_docs/langues.py)
   et mettez en commentaire la ligne du wolof.
2. Lancez `bash dssn/bin/tests-dssn.sh` : des tests doivent échouer. Le 22/12/2026 :
   `4 failed, 95 passed`, dont `test_langues_wolof_accepte_par_la_traduction` et
   `test_langues_utiles_presentes[wo]`.
3. Remettez la ligne : `git checkout src/backend/dssn_docs/langues.py`.
4. Relancez : tout doit réussir.

## Ce qu'il faut retenir

- Tout tourne dans les conteneurs ; rien à installer.
- Backend : `tests-backend.sh`, qui connaît nos 10 échecs attendus, écarte le test
  qui écrit dans yhub, et ne touche pas à la base `impress`. Ne pas ajouter de
  fichiers dans Docs pendant ce temps.
- Interface, yhub, y-provider : `yarn vitest run` ou `yarn test` dans leur conteneur.
- Jamais `make bootstrap-e2e` ici : il vide la base.
