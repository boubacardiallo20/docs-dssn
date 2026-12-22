# 12. Connexion, comptes et API externe

**Objectif :** comprendre comment une personne se connecte, comment son compte est
créé, comment partent les courriels, et comment une autre application (Conversations)
appelle Docs en son nom.

## Se connecter : OIDC

Docs ne garde aucun mot de passe. Il confie la connexion à un **fournisseur
d'identité** compatible OpenID Connect : Keycloak ici, ProConnect en France, et au
Sénégal un service d'identité de l'État ou un Keycloak de production
([`INFRA.md`](../INFRA.md), section 5).

```mermaid
sequenceDiagram
  actor N as Navigateur
  participant D as Django :8071
  participant K as Keycloak (:8083)
  N->>D: GET /api/v1.0/authenticate/
  D-->>N: redirection vers Keycloak (client « impress »)
  N->>K: page de connexion, identifiant + mot de passe
  K-->>N: redirection vers /api/v1.0/callback/?code=…
  N->>D: GET /callback/?code=…
  D->>K: échange le code contre des jetons (avec le secret du client)
  D->>D: retrouve ou crée l'utilisateur, ouvre la session
  D-->>N: cookie docs_sessionid, redirection vers :3000
```

Le code : [`OIDCAuthenticationBackend`](../../src/backend/core/authentication/backends.py#L37),
qui s'appuie sur la bibliothèque `django-lasuite`. Une personne est retrouvée par son
identifiant OIDC (`sub`), sinon par son adresse
([`get_user_by_sub_or_email`](../../src/backend/core/models.py#L135)). À la première
connexion, le compte est créé et les invitations en attente pour cette adresse
deviennent des accès (chapitre 5).

La session dure **12 heures** (`SESSION_COOKIE_AGE`, 43 200 s) et est gardée dans
Redis. Vider Redis déconnecte tout le monde.

Nos deux réglages de connexion (`common.local`) :

| Réglage | Valeur | Pourquoi |
|---|---|---|
| `FRONTEND_SILENT_LOGIN_ENABLED` | `True` | déjà connecté à Keycloak (par Conversations, par exemple), on entre dans Docs sans retaper son mot de passe |
| `OIDC_AUTH_REQUEST_EXTRA_PARAMS` | `{}` | le réglage officiel de développement demande le niveau de sécurité français `eidas1`, inconnu de notre Keycloak : il faisait redemander le mot de passe |

## Les comptes de test

Le royaume Keycloak de développement
([`docker/auth/realm.json`](../../docker/auth/realm.json)) contient quatre comptes :

| Identifiant | Mot de passe | Adresse | Usage |
|---|---|---|---|
| `impress` | `impress` | impress@impress.world | **le vôtre** : vos documents |
| `user-e2e-webkit` | `password-e2e-webkit` | user.test@webkit.test | exercices de ce guide |
| `user-e2e-chromium` | `password-e2e-chromium` | user.test@chromium.test | idem |
| `user-e2e-firefox` | `password-e2e-firefox` | user.test@firefox.test | idem |

Les comptes `user-e2e-*` servent aussi aux tests de bout en bout de Docs (chapitre
14). Ajouter un compte : console Keycloak http://localhost:8083/admin (`admin` /
`admin`), royaume `impress`, « Users ».

Keycloak refuse de donner un jeton contre un simple identifiant et mot de passe
(`unauthorized_client`, « direct access grants » désactivés) : il faut passer par la
page de connexion. C'est ce que fait [`dssn/bin/api.sh`](../bin/api.sh) (`connexion`).

## Les comptes en double

Une même personne peut avoir deux comptes (deux adresses, ou un changement de
fournisseur). L'administration permet de les **fusionner** : « Core » → « Users »,
cocher, action « Merge into another user ». Les accès, documents créés, invitations,
favoris et commentaires passent sur le compte gardé, l'autre est désactivé
([`user_account_reconciliation.md`](../../documentation/user_account_reconciliation.md)).

## Les courriels

Les invitations, demandes d'accès et mentions partent par Celery
([`tasks/mail.py`](../../src/backend/core/tasks/mail.py)). Ici, ils sont attrapés par
**Mailcatcher** et n'arrivent jamais à personne : http://localhost:1081. Les modèles
sont écrits en MJML dans [`src/mail/`](../../src/mail) et compilés en HTML et texte
dans `src/backend/core/templates/mail/` (`make mails-build`).

Mailcatcher garde les messages en mémoire : un redémarrage les efface.

## L'API externe : Docs au service d'autres applications

Avec `OIDC_RESOURCE_SERVER_ENABLED=True`, Docs accepte, sous `/external_api/v1.0/`,
des appels portant un **jeton OIDC** (`Authorization: Bearer …`) au lieu d'un cookie
([`resource_server.md`](../../documentation/resource_server.md)). Docs vérifie le
jeton auprès de Keycloak (introspection), puis agit **au nom de la personne** du
jeton, avec ses droits.

C'est ainsi que Conversations crée et lit des documents (guide de Conversations,
chapitre 9). Le réglage `EXTERNAL_API` (`common.local`) dit quelles actions sont
ouvertes :

| Ressource | Ouverte ? | Actions permises ici |
|---|---|---|
| `documents` | oui | `list`, `retrieve`, `create`, `children`, `formatted_content` |
| `document_access` | non | — |
| `document_invitation` | non | — |
| `users` | oui | `get_me` |

Une action absente de la liste n'existe tout simplement pas : `404`.

## Exercice : appeler l'API externe comme Conversations

Il faut un jeton de Keycloak, obtenu par la page de connexion puis échangé avec le
secret du client `impress` (valeur de développement, dans `env.d/development/common`).

```bash
cd /media/impact01/KINGSTON1/RESEARCH/DOCS_DSSN/docs
SEC=$(grep -E '^OIDC_RP_CLIENT_SECRET=' env.d/development/common | cut -d= -f2-)
RU=http://localhost:8071/api/v1.0/callback/
J=$(mktemp)
# 1. la page de connexion, puis le formulaire ; on s'arrête avant de revenir à Docs
curl -s -c $J -b $J -o /tmp/kc.html "http://localhost:8083/realms/impress/protocol/openid-connect/auth?response_type=code&client_id=impress&scope=openid%20email&state=x&nonce=y&redirect_uri=$(python3 -c "import urllib.parse; print(urllib.parse.quote('$RU', safe=''))")"
ACTION=$(grep -o 'action="[^"]*"' /tmp/kc.html | head -1 | sed 's/action="//; s/"$//; s/&amp;/\&/g')
LOC=$(curl -s -c $J -b $J -o /dev/null -w '%{redirect_url}' --data-urlencode username=user-e2e-webkit --data-urlencode password=password-e2e-webkit "$ACTION")
CODE=$(python3 -c "import urllib.parse; print(urllib.parse.parse_qs(urllib.parse.urlparse('$LOC').query)['code'][0])")
# 2. le code contre un jeton
TOK=$(curl -s -X POST http://localhost:8083/realms/impress/protocol/openid-connect/token \
  -d grant_type=authorization_code -d client_id=impress --data-urlencode "client_secret=$SEC" \
  --data-urlencode "code=$CODE" -d "redirect_uri=$RU" | python3 -c "import sys, json; print(json.load(sys.stdin)['access_token'])")
# 3. l'API externe
curl -s -H "Authorization: Bearer $TOK" localhost:8071/external_api/v1.0/users/me/
curl -s -o /dev/null -w '%{http_code}\n' -H "Authorization: Bearer $TOK" localhost:8071/external_api/v1.0/documents/
curl -s -o /dev/null -w '%{http_code}\n' localhost:8071/external_api/v1.0/users/me/
rm -f $J /tmp/kc.html; unset TOK
```

Résultats du 22/12/2026 : `users/me/` rend le compte E2E Webkit ; `documents/` 200
(53 documents visibles) ; sans jeton, 401 ; `documents/<id>/accesses/`, non ouvert,
404 ; `formatted-content`, ouvert pour Conversations, 200.

## Ce qu'il faut retenir

- Connexion par OIDC : Docs ne voit jamais de mot de passe ; session de 12 h dans
  Redis.
- Quatre comptes de test, dont le vôtre (`impress`) ; les exercices utilisent les
  trois autres.
- Courriels par Celery, attrapés par Mailcatcher.
- API externe : un jeton OIDC, les droits de la personne, et seulement les actions
  listées dans `EXTERNAL_API`.
