# 5. Droits et partage

**Objectif :** savoir qui peut lire, commenter, modifier, partager ou supprimer un
document, d'où vient ce droit, et où le code le décide.

Tout se décide dans Django, à un seul endroit :
[`Document.get_abilities`](../../src/backend/core/models.py#L1480). yhub,
l'interface et l'API externe ne font qu'appliquer sa réponse.

## Deux sources de droits

Une personne peut tenir son droit de deux façons.

**1. Un accès nommé** (`DocumentAccess`) : « cette personne a ce rôle sur ce
document ». Cinq rôles, du plus faible au plus fort
([`RoleChoices`](../../src/backend/core/choices.py#L40)) :

| Rôle | Lire | Commenter | Modifier | Partager, gérer le lien | Supprimer la racine |
|---|---|---|---|---|---|
| `reader` (lecteur) | ✅ | | | | |
| `commenter` (commentateur) | ✅ | ✅ | | | |
| `editor` (éditeur) | ✅ | ✅ | ✅ | | |
| `administrator` | ✅ | ✅ | ✅ | ✅ | |
| `owner` (propriétaire) | ✅ | ✅ | ✅ | ✅ | ✅ |

**2. Le lien** : chaque document a une portée (`link_reach`) et un rôle de lien
(`link_role`, lecteur, commentateur ou éditeur)
([`LinkReachChoices`](../../src/backend/core/choices.py#L54)) :

| Portée | À l'écran | Qui en profite |
|---|---|---|
| `restricted` | « Privé » | personne d'autre que les accès nommés (valeur par défaut) |
| `authenticated` | « Connecté » (badge « Interne ») | toute personne connectée qui a l'adresse |
| `public` | « Public » | tout le monde, même sans compte |

Le droit retenu est **le plus fort des deux**. Une personne venue par le lien n'a pas
d'accès nommé : elle ne voit pas la liste des membres ni l'historique des versions
(`accesses_view` et `versions_list` faux), et ne peut pas créer de sous-page.

![La fenêtre de partage : invitation en attente, deux accès nommés, lien « Connecté » en lecture seule](images/partage.png)

## L'arbre : les droits descendent

Un document peut avoir des sous-pages, qui ont des sous-pages… Les règles :

- **Les accès nommés ne se posent que sur la racine.** Sur une sous-page, l'API
  répond `403 "Accesses can only be given on a root document."` (vérifié). Le
  rôle d'une personne sur une sous-page est le plus fort de ses rôles sur la
  sous-page et tous ses ancêtres
  ([`get_role`](../../src/backend/core/models.py#L1358), qui cherche les accès sur
  les préfixes du `path`).
- **Le lien d'une sous-page ne peut pas être plus fermé que celui de ses
  ancêtres.** Une racine « Connecté » rend toutes ses sous-pages au moins « Connecté »
  ([`get_select_options`](../../src/backend/core/choices.py#L68) ne propose que des
  valeurs égales ou plus larges).
- **Créer une sous-page demande un vrai rôle d'éditeur ou plus**, jamais le lien
  seul.
- **Supprimer** : la racine, seulement par son propriétaire ; une sous-page, par un
  administrateur ou propriétaire, ou par son créateur s'il est encore éditeur et
  qu'elle n'a pas d'enfant.

Une conséquence : partager une racine avec quelqu'un lui ouvre **tout le sous-arbre**,
y compris les pages créées plus tard.

## Les capacités

`get_abilities` rend un dictionnaire de 33 entrées, chacune vraie ou fausse. Elles
arrivent avec chaque document (`GET /documents/<id>/`) et l'interface s'en sert pour
chaque bouton. Les plus utiles :

| Capacité | Vraie si… |
|---|---|
| `retrieve` | on peut lire |
| `update`, `partial_update` | on peut modifier (éditeur ou plus, par accès ou par lien) |
| `comment` | on peut commenter |
| `children_create` | on a un vrai rôle d'éditeur ou plus |
| `accesses_manage`, `link_configuration` | on est administrateur ou propriétaire |
| `accesses_create` | idem, et le document est une racine |
| `destroy` | règles ci-dessus |
| `versions_list` | on a un accès nommé (historique) |
| `ai_transform`, `ai_translate` | voir `AI_ALLOW_REACH_FROM` (chapitre 10) |
| `media_auth` | on peut lire, donc voir les images (chapitre 8) |
| `restore` | propriétaire d'un document dans la corbeille |

Un document dans la corbeille (`ancestors_deleted_at` rempli) perd presque toutes ses
capacités : il devient en lecture seule pour tout le monde.

## Les invitations

Inviter une adresse **sans compte** crée une `Invitation`, valable 7 jours
(`INVITATION_VALIDITY_DURATION`), et envoie un courriel par Celery. À la première
connexion de cette adresse, l'invitation devient un accès nommé
([`_convert_valid_invitations`](../../src/backend/core/models.py#L430)). Inviter une
adresse **qui a déjà un compte** crée tout de suite l'accès.

Une personne sans droit peut **demander l'accès** (`DocumentAskForAccess`) : les
administrateurs du document reçoivent un courriel et acceptent ou refusent.

## Quand un droit change

Retirer un accès ne coupe pas tout de suite un navigateur ouvert sur le document.
Django programme une tâche Celery
([`reset_service_connections_in_cascade`](../../src/backend/core/tasks/access.py#L20))
qui demande à yhub de revérifier les droits des navigateurs connectés, sur tout le
sous-arbre. Ceux qui ont perdu le droit d'écrire sont déconnectés et reconnectés en
lecture.

## Exercice : trois comptes, un document

Il faut trois comptes de test. Tous vos appels se font au nom de `webkit`, sauf
quand `DSSN_COMPTE=…` précède la commande.

```bash
cd /media/impact01/KINGSTON1/RESEARCH/DOCS_DSSN/docs
A="bash dssn/bin/api.sh"
$A connexion chromium >/dev/null; $A connexion firefox >/dev/null; $A connexion webkit >/dev/null
$A post /documents/ '{"title": "Essai guide — droits"}'      # notez l'id : ID
ID=…
```

**1. Personne d'autre ne voit le document.**

```bash
DSSN_COMPTE=chromium $A get /documents/$ID/          # HTTP 403
curl -s -o /dev/null -w '%{http_code}\n' localhost:8071/api/v1.0/documents/$ID/   # 401 sans session
```

**2. Donner le rôle d'éditeur à chromium.** Il faut son identifiant. La recherche
d'une personne demande l'adresse **complète** : `user.test@chromium` ne trouve rien
(plus de 3 caractères d'écart), pour empêcher de deviner les adresses des autres.

```bash
$A get "/users/?q=user.test@chromium.test"            # id : dde6e426-…
$A post /documents/$ID/accesses/ '{"user_id": "dde6e426-c459-47e4-b1dc-b432877a9717", "role": "editor"}'
DSSN_COMPTE=chromium $A get /documents/$ID/ | grep -E '"(update|destroy|accesses_manage)"'
```

Réponse : `update` vrai, `destroy` et `accesses_manage` faux. Un éditeur modifie, il
ne partage ni ne supprime.

**3. Ouvrir le lien aux personnes connectées, en lecture.**

```bash
$A put /documents/$ID/link-configuration/ '{"link_reach": "authenticated", "link_role": "reader"}'
DSSN_COMPTE=firefox $A get /documents/$ID/ | grep -E '"(retrieve|update|versions_list|accesses_view)"'
DSSN_COMPTE=firefox $A post /documents/$ID/children/ '{"title": "x"}'     # HTTP 403
```

firefox lit (`retrieve` vrai), mais ne modifie pas. Il ne voit ni les membres ni
l'historique, et ne crée pas de sous-page.

**4. Une sous-page hérite.**

```bash
DSSN_COMPTE=chromium $A post /documents/$ID/children/ '{"title": "Essai guide — enfant"}'   # HTTP 201 ; id : ENFANT
$A post /documents/$ENFANT/accesses/ '{"user_id": "dde6e426-c459-47e4-b1dc-b432877a9717", "role": "reader"}'
# HTTP 403 "Accesses can only be given on a root document."
```

chromium, éditeur de la racine, a créé la sous-page et peut la supprimer (`destroy`
vrai), car il en est le créateur et qu'elle n'a pas d'enfant.

**5. Le voir dans l'interface.** Connectez-vous en navigation privée avec
`user-e2e-webkit` / `password-e2e-webkit`, ouvrez le document, cliquez « Partagé ».

Effacer : `$A delete /documents/$ID/` (la racine emporte la sous-page dans la
corbeille).

## Ce qu'il faut retenir

- Un seul juge : `get_abilities`. Le droit retenu est le plus fort entre l'accès
  nommé et le lien.
- Accès nommés sur la racine seulement ; tout descend dans l'arbre.
- Le lien donne la lecture ou l'écriture, jamais la gestion, l'historique ni la
  création de sous-pages.
- Un droit retiré est appliqué aux navigateurs ouverts par une tâche Celery qui
  passe par yhub.
