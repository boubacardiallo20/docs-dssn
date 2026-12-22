# 4. Le serveur Django

**Objectif :** lire le code du backend sans se perdre : où sont les réglages, les
données, les adresses de l'API, les services et les tâches de fond.

Les règles officielles d'écriture du code sont dans [`AGENTS.md`](../../AGENTS.md),
sections « Backend » et « Python (Backend) ». Elles valent aussi pour nos ajouts.

## La carte

| Fichier | Lignes | Contenu |
|---|---|---|
| [`impress/settings.py`](../../src/backend/impress/settings.py) | 1 936 | tous les réglages, par classe d'environnement |
| [`impress/urls.py`](../../src/backend/impress/urls.py), [`core/urls.py`](../../src/backend/core/urls.py) | 66 + 139 | les adresses |
| [`core/models.py`](../../src/backend/core/models.py) | 2 685 | les 14 modèles de données |
| [`core/api/viewsets.py`](../../src/backend/core/api/viewsets.py) | 3 641 | les points d'entrée de l'API |
| [`core/api/serializers.py`](../../src/backend/core/api/serializers.py) | 1 131 | contrôle et mise en forme des données reçues et rendues |
| [`core/api/permissions.py`](../../src/backend/core/api/permissions.py) | 203 | qui peut appeler quoi |
| [`core/api/throttling.py`](../../src/backend/core/api/throttling.py) | — | limites de débit (IA, recherche d'utilisateurs, anonymes) |
| [`core/choices.py`](../../src/backend/core/choices.py) | 118 | rôles et portées de lien |
| [`core/services/`](../../src/backend/core/services) | — | dialogue avec yhub, y-provider, Docspec, l'IA, la recherche ; jetons JWT |
| [`core/tasks/`](../../src/backend/core/tasks) | — | tâches Celery |
| [`core/signals.py`](../../src/backend/core/signals.py) | — | réactions automatiques à un enregistrement (indexation) |
| [`core/admin.py`](../../src/backend/core/admin.py) | — | pages de l'administration |
| [`core/management/commands/`](../../src/backend/core/management/commands) | — | commandes `manage.py` |
| [`core/external_api/`](../../src/backend/core/external_api) | — | l'API pour les autres applications (chapitre 12) |

`AGENTS.md` donne un conseil utile : `viewsets.py`, `models.py` et `serializers.py`
ne se lisent jamais en entier. Chercher le nom, puis lire autour.

```bash
grep -n "def ai_transform" src/backend/core/api/viewsets.py
sed -n 2521,2560p src/backend/core/api/viewsets.py
```

## Les réglages

Docs utilise `django-configurations` : chaque environnement est une **classe** de
[`settings.py`](../../src/backend/impress/settings.py).

| Classe | Ligne | Usage |
|---|---|---|
| [`Base`](../../src/backend/impress/settings.py#L53) | 53 | tout ce qui est commun |
| [`Development`](../../src/backend/impress/settings.py#L1660) | 1660 | notre cas : `DEBUG`, tous les hôtes acceptés |
| [`Test`](../../src/backend/impress/settings.py#L1712) | 1712 | les tests ; tâches Celery exécutées sur place |
| [`Production`](../../src/backend/impress/settings.py#L1750) | 1750 | production ; `Staging`, `PreProduction`, `Demo`, `LoadTest` en héritent |

Deux variables choisissent : `DJANGO_CONFIGURATION` (la classe, `Development` ici) et
`DJANGO_SETTINGS_MODULE` (le fichier, **`dssn_docs.settings`** chez nous, qui
hérite de chaque classe d'origine, chapitre 11).

### D'où vient chaque valeur

Chaque réglage est écrit `NOM = values.Value(défaut, …)`. Sa valeur vient de
l'environnement du conteneur, rempli par les fichiers `env.d/development/` :

| Fichier | Suivi par git ? | Contenu |
|---|---|---|
| `common` | oui | réglages de développement officiels (+ 2 lignes DSSN, chapitre 11) |
| `common.local` | **non** | nos réglages : Albert, dictée, API externe, `DJANGO_SETTINGS_MODULE` ; contient la clé Albert |
| `postgresql`, `postgresql.local` | oui / non | accès à la base Django |
| `yhub`, `yhub-postgres` (+ `.local`) | oui / non | réglages de yhub, qui ne lit pas ceux de Django |
| `kc_auth`, `kc_postgresql` | oui | Keycloak |

**Le nom de la variable n'est pas toujours celui du réglage.** Sans `environ_name`
ni `environ_prefix=None`, `django-configurations` ajoute `DJANGO_` devant :
`LANGUAGE_CODE` se règle par `DJANGO_LANGUAGE_CODE`. La documentation officielle se
trompe ainsi sur deux noms ([`ETUDE.md`](../ETUDE.md), section 8). En cas de doute,
lire la ligne du réglage.

**Un réglage changé ne compte qu'après recréation du conteneur** (chapitre 2) :
`docker compose up -d --force-recreate app-dev celery-dev && docker compose restart nginx`.

### Voir les réglages en vigueur

Deux moyens :

- notre page d'administration **Paramètres de Docs › Réglages de l'instance**
  (http://localhost:8071/admin/dssn_docs/reglage/) : chaque réglage, sa variable, sa
  source (environnement ou défaut), secrets masqués ;
- le shell Django :

```bash
docker compose exec -T app-dev python manage.py shell -c "
from django.conf import settings as s
print(s.AI_MODEL, s.TRASHBIN_CUTOFF_DAYS, s.LANGUAGE_CODE, s.ROOT_URLCONF)"
```

Réponse le 22/12/2026 : `gemma-4-31b-it 30 en-us dssn_docs.urls`. La langue par
défaut est l'anglais ; un déploiement au Sénégal mettrait
`DJANGO_LANGUAGE_CODE=fr-fr`.

`post_setup` ([ligne 1527](../../src/backend/impress/settings.py#L1527)) ajuste les
réglages qui dépendent d'autres. Règle d'`AGENTS.md` : on y modifie les listes et
dictionnaires **sur place** (`append`, `insert`) ; une réaffectation y est ignorée
sans erreur.

## Les données

14 modèles dans [`core/models.py`](../../src/backend/core/models.py). Les tables
s'appellent `impress_<modèle>` (le nom de code de Docs est « impress »).

| Modèle | Table | Ce qu'il garde |
|---|---|---|
| [`User`](../../src/backend/core/models.py#L169) | `impress_user` | une personne : `sub` (identifiant OIDC), courriel, nom, langue |
| [`Document`](../../src/backend/core/models.py#L1090) | `impress_document` | titre, extrait, lien (portée + rôle), créateur, dates, suppression, chemin dans l'arbre, liste des pièces jointes — **pas le texte** |
| [`DocumentAccess`](../../src/backend/core/models.py#L1825) | `impress_document_access` | un rôle d'une personne (ou d'une équipe) sur un document |
| [`LinkTrace`](../../src/backend/core/models.py#L1762) | `impress_link_trace` | « cette personne est venue par le lien » : le document apparaît dans sa liste |
| [`DocumentFavorite`](../../src/backend/core/models.py#L1794) | `impress_document_favorite` | les favoris |
| [`Invitation`](../../src/backend/core/models.py#L2516) | `impress_invitation` | une invitation à une adresse qui n'a pas encore de compte |
| [`DocumentAskForAccess`](../../src/backend/core/models.py#L2009) | — | une demande d'accès en attente |
| [`Thread`](../../src/backend/core/models.py#L2199), [`Comment`](../../src/backend/core/models.py#L2263), [`Reaction`](../../src/backend/core/models.py#L2311) | — | fils de commentaires, commentaires, réactions |
| [`Mention`](../../src/backend/core/models.py#L2352) | — | une personne citée avec `@` ; déclenche un courriel |
| [`UserReconciliation`](../../src/backend/core/models.py#L511), `UserReconciliationCsvImport` | — | fusion de comptes en double (chapitre 12) |
| [`DocumentMigration`](../../src/backend/core/models.py#L2635) | — | suivi de la migration des anciens documents vers yhub |

L'arbre utilise `django-treebeard` (« materialized path ») : le champ `path` d'une
racine fait 7 caractères, celui d'un enfant 14, etc. Les ancêtres d'un document sont
donc les préfixes de son `path`, ce qui rend le calcul des droits hérités rapide
(chapitre 5).

```bash
docker compose exec -T postgresql psql -U dinum -d impress -c \
  "select left(path,14) path, depth, title from impress_document where title like 'Essai guide%' order by path;"
```

## L'API

Les adresses sont déclarées dans [`core/urls.py`](../../src/backend/core/urls.py) :
un routeur DRF pour `documents` et `users`, et des routeurs imbriqués pour
`documents/<id>/accesses/`, `invitations/`, `ask-for-access/`, `threads/`,
`threads/<id>/comments/`. Le tout est servi sous `/api/v1.0/` ; le shell en compte
**261** avec nos ajouts.

Les actions sur un document sont des méthodes de
[`DocumentViewSet`](../../src/backend/core/api/viewsets.py#L464), marquées
`@drf.decorators.action`. Les plus utiles :

| Méthode | Adresse | Rôle |
|---|---|---|
| `list`, `retrieve`, `perform_create` | `documents/`, `documents/<id>/` | lister, lire, créer |
| [`abilities`](../../src/backend/core/api/viewsets.py#L758) | `documents/<id>/abilities/` | les capacités, pour yhub |
| [`children`](../../src/backend/core/api/viewsets.py#L1297), [`tree`](../../src/backend/core/api/viewsets.py#L1426), [`move`](../../src/backend/core/api/viewsets.py#L1121) | `…/children/`, `…/tree/`, `…/move/` | l'arbre |
| [`trashbin`](../../src/backend/core/api/viewsets.py#L944), [`restore`](../../src/backend/core/api/viewsets.py#L1269) | `documents/trashbin/`, `…/restore/` | corbeille |
| [`duplicate`](../../src/backend/core/api/viewsets.py#L1530) | `…/duplicate/` | copie |
| [`link_configuration`](../../src/backend/core/api/viewsets.py#L2113) | `…/link-configuration/` | qui peut ouvrir le lien |
| [`attachment_upload`](../../src/backend/core/api/viewsets.py#L2197), [`media_auth`](../../src/backend/core/api/viewsets.py#L2349) | `…/attachment-upload/`, `documents/media-auth/` | fichiers (chapitre 8) |
| [`ai_transform`](../../src/backend/core/api/viewsets.py#L2528), [`ai_translate`](../../src/backend/core/api/viewsets.py#L2566) | `…/ai-transform/`, `…/ai-translate/` | IA (chapitre 10) |
| [`formatted_content`](../../src/backend/core/api/viewsets.py#L2779) | `…/formatted-content/` | le texte en Markdown, HTML ou JSON |
| [`content_updated`](../../src/backend/core/api/viewsets.py#L1019) | `…/content-updated/` | appelée par yhub seulement |

La liste complète, avec les paramètres, est servie par Swagger :
http://localhost:8071/api/v1.0/swagger/.

### Le chemin d'une requête dans Django

1. **Authentification** : le cookie de session (`docs_sessionid`) ; pour l'API
   externe, un jeton OIDC (chapitre 12).
2. **Permission** : [`DocumentPermission`](../../src/backend/core/api/permissions.py#L126)
   demande au document ses capacités (`get_abilities`) et vérifie celle de l'action.
3. **Limite de débit** : les classes de [`throttling.py`](../../src/backend/core/api/throttling.py).
4. **Contrôle des données** : le sérialiseur de l'action (`is_valid`).
5. **Action**, puis réponse JSON.

## Les services

| Fichier | Classe | Parle à |
|---|---|---|
| [`yhub_services.py`](../../src/backend/core/services/yhub_services.py) | [`YHubService`](../../src/backend/core/services/yhub_services.py#L64) | yhub : `get_ydoc`, `create_ydoc`, `delete_ydoc`, `restore_ydoc`, `reset_ydoc`, `migrate`, `reset_connections` |
| [`converter_services.py`](../../src/backend/core/services/converter_services.py) | `Converter`, `YdocConverter`, `DocSpecConverter` | y-provider et Docspec (chapitre 9) |
| [`jwt_services.py`](../../src/backend/core/services/jwt_services.py) | [`JWTService`](../../src/backend/core/services/jwt_services.py#L177) | signe les jetons de courte durée envoyés à yhub et y-provider, avec `data/jwt/private.pem` |
| [`ai_services/legacy.py`](../../src/backend/core/services/ai_services/legacy.py) | — | l'IA (chapitre 10) |
| [`search_indexers.py`](../../src/backend/core/services/search_indexers.py) | — | la recherche plein texte « Find » (non installée ici) |

Les programmes se font confiance par **jetons JWT signés**, jamais par un mot de passe
partagé. Django signe avec sa clé privée et publie la clé publique sur
`/api/v1.0/jwks` ; yhub fait de même sur `/collaboration/jwks/v1`. Chacun vérifie
l'autre avec la clé publiée ([`architecture.md`](../../documentation/architecture.md),
section « Service-to-service trust »). Les deux clés de développement sont dans
`data/jwt/` (ignoré par git).

## Les tâches de fond

Celery ([`impress/celery_app.py`](../../src/backend/impress/celery_app.py)) prend dans
Redis ce qui ne doit pas faire attendre une requête :

| Fichier | Tâches |
|---|---|
| [`tasks/mail.py`](../../src/backend/core/tasks/mail.py) | invitations, demandes d'accès, mentions, document créé |
| [`tasks/access.py`](../../src/backend/core/tasks/access.py) | après un changement de droits, faire revérifier par yhub les navigateurs connectés, sur tout le sous-arbre |
| [`tasks/documents.py`](../../src/backend/core/tasks/documents.py) | restaurer ou supprimer dans yhub, document par document |
| [`tasks/search.py`](../../src/backend/core/tasks/search.py) | indexation (sans effet ici : pas de « Find ») |
| [`tasks/user_reconciliation.py`](../../src/backend/core/tasks/user_reconciliation.py) | import d'un fichier de fusion de comptes |

Il n'y a **pas de tâches planifiées** (pas de « beat ») : en production, le travail
périodique se fait par des tâches Kubernetes (`backend.cronjobs` du chart Helm).

## Les commandes `manage.py`

```bash
docker compose exec -T app-dev python manage.py help | sed -n '/\[core\]/,/^$/p'
```

| Commande | Usage | Prudence |
|---|---|---|
| `migrate` | met la base à jour après une mise à jour de Docs | sûre (`make migrate`) |
| `migrate_documents` | passe le texte des anciens documents (S3) à yhub | reprend où elle s'est arrêtée |
| `clean_document` | vide un document (bac à sable d'accueil) | efface du texte |
| `anonymize_database` | remplace les données personnelles par des fausses | **irréversible**, pour une copie de test seulement |
| `index` | indexe tout pour la recherche | sans effet ici |
| `createsuperuser` | crée un compte d'administration | — |

## Exercice : du bouton à la ligne de code

Question : que se passe-t-il quand on clique « Dupliquer » dans le menu « … » ?

1. Swagger (http://localhost:8071/api/v1.0/swagger/) montre `POST
   /documents/{id}/duplicate/`.
2. `grep -n "def duplicate" src/backend/core/api/viewsets.py` → ligne 1530.
3. Lisez la méthode : elle vérifie la capacité `duplicate`, copie la ligne, les
   accès si demandé, les pièces jointes dans MinIO, puis demande le texte à yhub
   (`get_ydoc`) et le recrée sous le nouvel identifiant (`create_ydoc`).
4. Essayez-le sur un document d'essai :

```bash
bash dssn/bin/api.sh post /documents/$ID/duplicate/ '{}'
```

Effacez la copie ensuite (`delete`, chapitre 3).

## Ce qu'il faut retenir

- Réglages : une classe par environnement, des valeurs lues dans `env.d/`, souvent
  préfixées `DJANGO_` ; recréer le conteneur après un changement.
- Données : 14 modèles, un arbre par `path`, aucun texte.
- API : `DocumentViewSet` et ses actions ; Swagger pour la liste.
- Confiance entre programmes : jetons JWT signés, clés publiques publiées.
