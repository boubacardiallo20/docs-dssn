# 3. Le parcours d'un document

**Objectif :** suivre un document de sa création jusqu'à l'enregistrement de chaque
frappe, en sachant à chaque étape quel programme agit et quelle ligne de code s'en
charge.

Le schéma officiel de cette séquence est dans
[`architecture.md`](../../documentation/architecture.md), section « Opening and
editing a document ».

## Les six étapes

```mermaid
sequenceDiagram
  autonumber
  actor N as Navigateur
  participant D as Django (app-dev)
  participant Y as yhub
  participant V as Valkey
  participant P as Postgres de yhub
  N->>D: POST /api/v1.0/documents/ (titre)
  D->>D: crée la ligne, donne le rôle « owner »
  N->>D: GET /documents/<id>/ (métadonnées + capacités)
  N->>Y: websocket /collaboration/ws/v1/docs/<id> (cookie)
  Y->>D: GET /users/me/ puis /documents/<id>/abilities/
  Y->>P: lit l'état enregistré
  Y-->>N: le texte
  loop à chaque frappe
    N->>Y: une petite mise à jour Yjs
    Y->>V: l'ajoute au flux
    Y-->>N: la renvoie aux autres navigateurs
  end
  Note over Y,P: 10 s plus tard (YHUB_TASK_DEBOUNCE_MS)
  V->>Y: le worker prend la tâche « compact »
  Y->>P: fusionne et enregistre
  Y->>D: POST /documents/<id>/content-updated/
  D->>D: updated_at = maintenant ; indexation différée
```

### 1. Création

`POST /api/v1.0/documents/` arrive dans
[`perform_create`](../../src/backend/core/api/viewsets.py#L846). Django :

- crée une **racine** d'arbre (`Document.add_root`) : chaque document est un nœud
  d'un arbre, rangé par son champ `path` (bibliothèque `django-treebeard`) ;
- donne au créateur le rôle `owner` (`DocumentAccess`) ;
- **n'écrit aucun texte** : un document neuf est vide, et yhub n'en sait encore rien.

Si la requête contient un fichier (import), la conversion se fait d'abord
([`_apply_uploaded_file_conversion`](../../src/backend/core/api/viewsets.py#L770)),
puis le texte converti est envoyé à yhub
([`_create_collaboration_document`](../../src/backend/core/api/viewsets.py#L830),
qui appelle [`create_ydoc`](../../src/backend/core/services/yhub_services.py#L278)).
Le chapitre 9 détaille ce cas.

### 2. Lecture des métadonnées

`GET /api/v1.0/documents/<id>/` rend le titre, le lien, les dates et surtout
`abilities`, la liste de ce que la personne peut faire (chapitre 5). L'interface s'en
sert pour afficher ou cacher chaque bouton.

### 3. Ouverture du websocket

L'interface ouvre `ws://localhost:3002/collaboration/ws/v1/docs/<id>`
([`useProviderStore.tsx`, `new WebsocketProvider`](../../src/frontend/apps/impress/src/features/docs/doc-management/stores/useProviderStore.tsx#L201)).
Le navigateur y joint son cookie de session `docs_sessionid`.

yhub ne décide rien seul. Il pose deux questions à Django
([`backend.ts`](../../src/yhub-server/src/backend.ts#L214), lignes 214 et 243) :

- `GET /api/v1.0/users/me/`, avec le cookie : qui est-ce ?
- `GET /api/v1.0/documents/<id>/abilities/` : que peut-il faire ?

Selon la réponse, la connexion est en lecture (`-r--`) ou en écriture (`-ru-`). Ces
codes apparaissent dans les messages de yhub (`"ydoc":"-ru-"`).

### 4. Les frappes

Chaque frappe produit une petite mise à jour Yjs, de quelques octets. yhub l'ajoute
à un flux dans Valkey et la renvoie aux autres navigateurs ouverts sur le même
document. Rien n'est encore écrit dans une base.

### 5. L'enregistrement

Une mise à jour attend 10 secondes dans le flux
(`YHUB_TASK_DEBOUNCE_MS`, [`config.ts`](../../src/yhub-server/src/config.ts#L55)).
Puis la partie « worker » de yhub prend la tâche `compact`. Elle fusionne les mises à
jour avec l'état enregistré, écrit le résultat dans `yhub-postgres` (table
`yhub_ydoc_v1`), puis efface du flux ce qui est enregistré.

### 6. Django est prévenu

Après un enregistrement, yhub appelle
`POST /api/v1.0/documents/<id>/content-updated/`
([`touchDocument`](../../src/yhub-server/src/backend.ts#L279)), signé de sa propre clé.
Django ([`content_updated`](../../src/backend/core/api/viewsets.py#L1019)) met
`updated_at` à jour, le reporte sur les documents parents, et programme
l'indexation pour la recherche. C'est pour cela que la liste « modifié il y a… » suit
les frappes, alors que Django ne voit jamais le texte.

## Exercice 1 : créer un document et le relire

Avec le compte de test `webkit` (chapitre « Avant de commencer » du
[README](README.md)) :

```bash
cd /media/impact01/KINGSTON1/RESEARCH/DOCS_DSSN/docs
A="bash dssn/bin/api.sh"
$A connexion webkit
$A post /documents/ '{"title": "Essai guide — parcours"}'
```

Notez l'`id` rendu (on l'appelle `ID` ci-dessous), puis :

```bash
ID=…                                  # collez l'id
$A get "/documents/$ID/formatted-content/?content_format=markdown"
```

Réponse obtenue le 22/12/2026 : `"content": null`. Le document existe pour Django,
mais yhub n'a aucun texte à rendre.

## Exercice 2 : importer un fichier Markdown

```bash
printf '# Essai guide — import\n\nUn paragraphe avec du **gras**.\n\n- point un\n- point deux\n' > /tmp/essai.md
$A envoyer /documents/ /tmp/essai.md                 # HTTP 201 ; le titre devient « essai.md »
ID2=…
$A get "/documents/$ID2/formatted-content/?content_format=markdown"
$A get "/documents/$ID2/formatted-content/?content_format=html"
```

Le Markdown revient légèrement réécrit (`*` au lieu de `-` pour les puces). Le texte
a fait l'aller-retour Markdown → blocs BlockNote → Yjs → yhub → Yjs → blocs →
Markdown, et seul le convertisseur sait faire chaque passage (chapitre 9).

Voir la ligne enregistrée par yhub :

```bash
docker compose exec -T yhub-postgres psql -U dinum -d yhub -c \
  "select org, docid, branch, length(gcdoc) octets from yhub_ydoc_v1 where docid='$ID2';"
```

Une ligne : `org = docs`, `branch = main`, environ 1 000 octets. Le texte n'y est pas
lisible : c'est l'état Yjs, en binaire.

**Piège vu en préparant cet exercice :** envoyé avec le type
`application/octet-stream` (ce que fait `curl -F` par défaut), un `.md` est lu comme
du Yjs. Le convertisseur répond `400 Invalid content` et Django renvoie une **erreur
500** au lieu d'une erreur claire. Le navigateur, lui, envoie `text/markdown`. L'outil
`api.sh` donne le bon type selon l'extension du fichier.

## Exercice 3 : voir yhub et Django travailler

1. Dans un terminal :
   `docker compose logs -f --no-log-prefix app-dev | grep -E "content-updated|abilities|users/me"`
2. Connectez-vous à http://localhost:3000 en navigation privée avec
   `user-e2e-webkit` / `password-e2e-webkit`. Ouvrez « Essai guide — parcours ».
3. Tapez une phrase.

Vous voyez d'abord `users/me` et `abilities` (étape 3), puis, une dizaine de
secondes après la dernière frappe, `POST …/content-updated/ HTTP/1.1" 204` (étape 6).
Relancez ensuite la commande `formatted-content` de l'exercice 1 : la phrase est là.

Le 22/12/2026, deux navigateurs automatisés ouverts sur le même document, avec deux
comptes : la phrase tapée dans l'un est apparue dans l'autre en **0,8 seconde**, et
Django a reçu `content-updated` environ 10 secondes plus tard.

![Deux comptes sur le même document : le curseur de l'autre est visible](images/collaboration.png)

## Effacer ce que vous avez créé

```bash
$A delete /documents/$ID/        # va dans la corbeille de webkit
$A delete /documents/$ID2/
```

La corbeille garde le document 30 jours, puis il n'est plus restaurable. Il n'est
pourtant pas effacé des bases (chapitre 13).

## Ce qu'il faut retenir

- Django crée le document, yhub reçoit son texte. Un document neuf n'a pas de texte.
- yhub demande à Django « qui ? » et « quels droits ? » à chaque connexion.
- Les frappes passent par Valkey, sont enregistrées environ 10 s plus tard, puis
  Django en est prévenu par `content-updated`.
- Pour lire le texte depuis Django : `formatted-content`, qui le demande à yhub.
