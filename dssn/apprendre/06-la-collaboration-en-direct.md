# 6. La collaboration en direct

**Objectif :** comprendre comment plusieurs personnes écrivent dans le même document
sans s'écraser, ce que fait yhub, et ce qui se passe hors ligne ou derrière un
réseau qui bloque les websockets.

Sources officielles : [`collaboration.md`](../../documentation/collaboration.md) (la
partie utilisateur) et [`src/yhub-server/README.md`](../../src/yhub-server/README.md)
(le serveur, 1 118 lignes, très complet).

## Yjs en deux phrases

Le document n'est pas un texte qu'on remplace, mais une suite de petites
modifications qui se fusionnent toujours de la même façon, quel que soit leur ordre
d'arrivée. Deux personnes qui tapent au même endroit en même temps obtiennent le même
résultat chez l'une, chez l'autre et sur le serveur : il n'y a jamais de conflit à
résoudre.

L'éditeur BlockNote range ses blocs dans un document Yjs. Le navigateur envoie chaque
modification à yhub, qui la diffuse et l'enregistre.

## yhub : une fine couche autour de `@y/hub`

Le dossier [`src/yhub-server/`](../../src/yhub-server) n'est pas un serveur écrit par
l'équipe de Docs : c'est un réglage de `@y/hub` (version 0.11, licence AGPL,
chapitre 1). Les fichiers :

| Fichier | Rôle |
|---|---|
| [`server.ts`](../../src/yhub-server/src/server.ts) | assemble le tout : droits, enregistrement, migration, notification de Django |
| [`config.ts`](../../src/yhub-server/src/config.ts) | lit et vérifie chaque variable d'environnement au démarrage ; refuse de démarrer sur une valeur fausse |
| [`backend.ts`](../../src/yhub-server/src/backend.ts) | les appels à Django et les clés |
| [`permissions.ts`](../../src/yhub-server/src/permissions.ts) | la politique de droits de Docs, traduite pour yhub |
| [`api.ts`](../../src/yhub-server/src/api.ts) | les routes ajoutées : `create-ydoc`, `restore-ydoc`, `reset-ydoc`, `migrate`, `reset-connections` |
| [`migration.ts`](../../src/yhub-server/src/migration.ts) | relit les anciens documents (avant la v6) dans MinIO |

### Deux moitiés

| Moitié | Travail | Réglage |
|---|---|---|
| serveur | reçoit les websockets, sert les routes, écrit chaque modification dans le flux Valkey | `YHUB_ROLE=server` |
| worker | prend les tâches dans le flux, fusionne, enregistre dans Postgres, nettoie le flux | `YHUB_ROLE=worker` |

Ici, un seul conteneur fait les deux (`YHUB_ROLE` absent). En production, on les
sépare pour multiplier les serveurs selon le nombre de personnes connectées, et les
workers selon le volume d'écriture. Aucune « session collante » n'est nécessaire :
les serveurs s'échangent les modifications par le flux.

### Où va le texte

| Endroit | Contenu | Durée |
|---|---|---|
| Valkey (`yhub-valkey`, clés `yhub:*`) | les modifications pas encore enregistrées | quelques secondes ; `appendonly yes` pour ne rien perdre si Valkey s'arrête |
| `yhub-postgres`, table `yhub_ydoc_v1` | l'état fusionné de chaque document (une ligne par document, colonne `gcdoc`) | permanent |
| `yhub-postgres`, table `yhub_ydoc_versions_v1` | versions nommées | permanent |
| `yhub-postgres`, table `yhub_ydoc_tombstones_v1` | documents marqués supprimés côté yhub | permanent |
| MinIO, seau `yhub-storage` | la même chose que Postgres, si `YHUB_S3_PERSISTENCE=true` (faux ici) | — |

Le schéma de cette base n'est **jamais** créé au démarrage. Après une mise à jour de
yhub, lancer `make migrate-yhub` ; sinon chaque lecture échoue avec `relation "…"
does not exist` (README de yhub, section « Database schema »).

## Les droits, vus par yhub

À chaque connexion, yhub demande à Django l'identité puis les capacités (chapitre 3),
et les traduit en masques `crud` ([`browserDocumentPermissions`](../../src/yhub-server/src/permissions.ts#L107)).
Un `-` interdit la lettre : `-r--` = lecture seule, `-ru-` = lecture et
modification.

| Facette | Lecteur | Éditeur |
|---|---|---|
| `ydoc` (le texte) | `-r--` | `-ru-` |
| `awareness` (les curseurs) | `-r--` : **voit les curseurs des autres, ne montre pas le sien** | `-ru-` |
| `history` | depuis la date de son accès | idem, et peut revenir en arrière |

Ces masques apparaissent dans les messages de yhub à chaque connexion. Le 22/12/2026,
firefox, lecteur par le lien :

```
"module":"ws", "userid":"99c8a7d5-…", "ydoc":"-r--", "awareness":"-r--", "ws":"-r--", "msg":"client connected"
```

yhub applique lui-même ces masques : un navigateur modifié qui enverrait quand même
des frappes serait ignoré.

## Les versions

- Une version, c'est **une minute** d'activité : les modifications à moins d'une
  minute d'écart sont regroupées, quel qu'en soit l'auteur
  (`COLLABORATION_VERSION_GRANULARITY_MS`, 60 000).
- Chacun ne voit l'historique **qu'à partir du moment où il a reçu l'accès** (à ce
  document ou à un ancêtre). Une personne venue par le lien seul n'a pas d'historique.
- **Restaurer** une version (menu « … » → « Historique ») est permis à
  tout éditeur. Rien n'est détruit : la restauration est elle-même une modification,
  qu'on peut annuler en restaurant la version d'avant.

## Si le websocket est bloqué

Certains réseaux (proxys d'entreprise, portails Wi-Fi) refusent les websockets.
L'éditeur passe alors seul en mode « interrogation » par HTTP
([`useProviderStore.tsx`, `HttpProvider`](../../src/frontend/apps/impress/src/features/docs/doc-management/stores/useProviderStore.tsx#L240)) :

- ses frappes partent environ une seconde après la dernière touche ;
- il relit le document toutes les 10 secondes
  (`COLLABORATION_HTTP_FALLBACK_SYNC_INTERVAL`, 10 000) ;
- **chaque relecture transfère tout le document** : coûteux pour un gros document lu
  par beaucoup de monde ;
- le websocket est retenté en dessous ; dès qu'il passe, l'éditeur y revient.

Rien n'est en conflit : les deux chemins publient le même document Yjs. Pour cela,
la route `/collaboration/ydoc/` doit être publique en production.

## Hors ligne

Chaque document ouvert est copié dans le navigateur (IndexedDB, une base par document)
([`new IndexeddbPersistence`](../../src/frontend/apps/impress/src/features/docs/doc-management/stores/useProviderStore.tsx#L144)).
Hors ligne, on voit la dernière version et on peut écrire ; tout repart à la
reconnexion, et Yjs fusionne.

Deux choses à savoir :

- une copie est effacée quand personne ne l'a ouverte depuis **30 jours**
  (`COLLABORATION_LOCAL_DOC_RETENTION_DAYS`) ;
- **la copie n'est pas effacée à la déconnexion.** Sur un ordinateur partagé, la
  personne suivante qui utilise le même profil de navigateur a les documents de la
  précédente dans IndexedDB. La documentation officielle le reconnaît (« a deliberate
  gap ») : c'est prévu, pas encore fait. Pour un poste partagé dans une
  administration, utiliser un profil de navigateur par personne.

## Exercice 1 : regarder une connexion

```bash
cd /media/impact01/KINGSTON1/RESEARCH/DOCS_DSSN/docs
docker compose logs -f --no-log-prefix yhub | grep --line-buffered '"module":"ws"' | cut -c1-260
```

Ouvrez un de vos documents à http://localhost:3000. Vous voyez `client connected`
avec vos droits (`"ydoc":"-ru-"` si vous êtes éditeur). Fermez l'onglet : la même
ligne revient avec `"code":1001` (le navigateur est parti).

## Exercice 2 : la santé de yhub et son flux

```bash
curl -s localhost:3002/collaboration/ready/v1                    # postgres ok, redis ok
docker compose exec -T yhub-valkey valkey-cli --scan | head       # clés yhub:*
docker compose exec -T yhub-valkey valkey-cli config get appendonly
docker compose exec -T yhub-postgres psql -U dinum -d yhub -c \
  "select count(*) documents, pg_size_pretty(pg_total_relation_size('yhub_ydoc_v1')) taille from yhub_ydoc_v1;"
```

Le 22/12/2026 : 242 documents, 1 792 ko. Entre deux frappes, le flux est vide : le
worker a tout enregistré.

## Exercice 3 : deux personnes à la fois

Ouvrez le même document dans deux fenêtres, l'une normale (votre compte), l'autre
en navigation privée avec `user-e2e-webkit` (donnez-lui d'abord un accès
d'éditeur, chapitre 5). Tapez dans l'une : le texte et le curseur coloré apparaissent
dans l'autre en moins d'une seconde. Mettez la seconde en lecteur : son curseur
disparaît de la première, mais elle voit toujours le vôtre.

## Ce qu'il faut retenir

- yhub = `@y/hub` + la politique de Docs ; il garde le texte, Django garde les droits.
- Serveur et worker : diffuser tout de suite, enregistrer dans les 10 secondes.
- Lecteur : voit les curseurs, ne montre pas le sien ; historique depuis son accès.
- Websocket bloqué : repli automatique par HTTP, plus lent et plus coûteux.
- Copies locales gardées 30 jours, **même après déconnexion**.
