# 2. Lancer et observer

**Objectif :** démarrer et arrêter Docs sans risque, savoir s'il va bien, lire ses
messages, et ouvrir chaque console.

## Les commandes sûres

Toutes se lancent depuis le dossier `docs` :

```bash
cd /media/impact01/KINGSTON1/RESEARCH/DOCS_DSSN/docs
```

| Besoin | Commande | Effet |
|---|---|---|
| démarrer (cas courant) | `docker compose start` | relance les conteneurs existants, avec leurs données ; 30 s environ |
| arrêter | `docker compose stop` | arrête tout ; rien n'est supprimé |
| état | `docker compose ps --format '{{.Service}}\t{{.Status}}'` | 15 « Up », dont 7 « (healthy) » |
| redémarrer un programme | `docker compose restart app-dev` | même conteneur, mêmes données |
| prendre en compte un réglage changé (`env.d/…`) | `docker compose up -d --force-recreate app-dev celery-dev && docker compose restart nginx` | recrée le backend avec les nouveaux réglages (voir plus bas pour Nginx) |
| tout recréer (après une mise à jour) | `make run` | recrée chaque conteneur dans le bon ordre, Nginx en dernier |

`make stop` fait la même chose que `docker compose stop`. Après un redémarrage de
l'ordinateur, seul le convertisseur repart tout seul (`restart: unless-stopped`) :
lancer `docker compose start`.

## Les commandes dangereuses

| Commande | Danger |
|---|---|
| `make bootstrap`, `make demo`, `make resetdb` | **vident la base Django** (`flush`) : comptes, documents, droits. `make demo` crée ensuite des comptes et documents de démonstration (`src/backend/demo/defaults.py`). |
| `docker compose down` | supprime les conteneurs. La base Django n'a **pas de volume nommé** : au prochain `up`, Postgres démarre sur une base vide. Les anciennes données restent dans un volume « anonyme » orphelin, difficile à retrouver. |
| `docker compose down -v` | supprime aussi les volumes : texte des documents (`docs_yhub-pgdata`) et base Django perdus pour de bon. |
| `docker volume prune` | efface les volumes orphelins, dont l'ancienne base Django après un `down`. |

Pourquoi la base Django est-elle « anonyme » ? Le service `postgresql` de
[`compose.yml`](../../compose.yml) ne déclare pas de volume pour ses données ; Docker
en crée un sans nom, rattaché au conteneur. Tant que le conteneur existe (`stop`,
`start`, `restart`, et même un `up` qui le recrée), Docker le reprend. Vérifié le
22/12/2026 : un `docker compose run` des tests a recréé `postgresql` et
`mailcatcher` à 11 h 04. Docker a repris le volume et vos 145 documents étaient
intacts. Le chapitre 13 explique comment sauvegarder.

Pour voir ce volume :

```bash
docker inspect docs-postgresql-1 --format '{{range .Mounts}}{{.Name}} -> {{.Destination}}{{"\n"}}{{end}}'
```

## Les adresses

| Adresse | Programme | Compte |
|---|---|---|
| http://localhost:3000 | Docs | `impress` / `impress` (le vôtre) ; comptes de test `user-e2e-webkit` / `password-e2e-webkit` (idem `chromium`, `firefox`) |
| http://localhost:8071/admin | administration Django | `admin@example.com` / `admin` |
| http://localhost:8071/api/v1.0/swagger/ | la liste de l'API (Swagger), servie en développement (`DEBUG`) | aucun |
| http://localhost:8083/admin | console de Keycloak (comptes) | `admin` / `admin` |
| http://localhost:9001 | console de MinIO (fichiers) | `impress` / `password` |
| http://localhost:1081 | courriels attrapés | aucun |
| http://localhost:3002/collaboration/ready/v1 | santé de yhub | aucun |

**Ouvrir l'administration en navigation privée.** Docs et l'administration partagent
le même cookie de session sur `localhost` : se connecter à l'une déconnecte de
l'autre ([`ETUDE.md`](../ETUDE.md), section 6).

## Savoir si tout va bien

| Vérification | Réponse attendue | Ce qu'elle prouve |
|---|---|---|
| `curl -s localhost:8071/api/v1.0/config/ \| head -c 80` | du JSON | Django répond |
| `curl -s localhost:3002/collaboration/ping/v1` | `{"status":"pong"}` | yhub est vivant |
| `curl -s localhost:3002/collaboration/ready/v1` | `"postgres":"ok","redis":"ok"` | yhub joint ses deux bases |
| `curl -s localhost:3002/collaboration/jwks/v1 \| head -c 40` | `{"keys":[…` | yhub publie sa clé publique |
| `curl -s localhost:8071/api/v1.0/jwks \| head -c 40` | `{"keys":[…` | Django publie sa clé publique |
| `curl -s -o /dev/null -w '%{http_code}' localhost:8083/admin/` | `302` | Nginx et Keycloak répondent |
| `bash dssn/bin/api.sh connexion webkit` | `"email": "user.test@webkit.test"` puis `HTTP 200` | la connexion complète marche (chapitre 12) |

`ping` et `ready` ne posent pas la même question
([`src/yhub-server/README.md`](../../src/yhub-server/README.md), section du
début) : `ping` dit « je tourne », `ready` dit « je peux servir ». Le second écrit une
clé de test dans Valkey au lieu d'un simple `PING`, pour détecter un Valkey passé en
lecture seule.

## Lire les messages

```bash
docker compose logs -f app-dev                 # le backend, en direct (= make logs)
docker compose logs --since 10m yhub           # yhub, les 10 dernières minutes
docker compose logs --since 1h celery-dev | grep -E 'received|succeeded|failed'
docker compose logs -f app-dev yhub            # deux programmes mêlés
```

| Programme | Ce qu'on y lit |
|---|---|
| `app-dev` | chaque requête HTTP avec son code (`"GET /api/v1.0/documents/… HTTP/1.1" 200`), les erreurs Python complètes, les appels à Albert |
| `yhub` | du JSON, une ligne par évènement : connexion (`"module":"ws"`, droits `"ydoc":"-ru-"`), enregistrement (`"taskType":"compact"`) |
| `celery-dev` | chaque tâche reçue puis réussie ou ratée (`send_invitation_mail`, `reset_service_connections_in_cascade`…) |
| `y-provider-development-converter` | presque rien : les erreurs de conversion ne s'y affichent qu'en mode debug |
| `frontend-development` | la compilation des pages par Next.js (`✓ Compiled /docs/[id]`) |
| `keycloak` | les connexions refusées |

Les lignes de yhub sont du JSON. Pour les lire :

```bash
docker compose logs --since 5m --no-log-prefix yhub | python3 -c "
import sys, json, datetime
for l in sys.stdin:
    try: d = json.loads(l)
    except ValueError: continue
    t = datetime.datetime.fromtimestamp(d['time']/1000).strftime('%H:%M:%S')
    print(t, d.get('module'), d.get('taskType', ''), d.get('msg', ''))"
```

## Le piège de Nginx

Après tout `up --force-recreate app-dev`, redémarrer Nginx :
`docker compose restart nginx`. Le Nginx de développement retient l'adresse
interne de `app-dev` au démarrage. Si `app-dev` change d'adresse, l'envoi d'images
marche encore, mais leur affichage échoue : erreur 500 et « Connection refused » sur
`media-auth` dans `docker compose logs nginx`. `make run` recrée Nginx en dernier et
n'a pas ce problème.

## Exercice : observer une page qui s'ouvre

1. Dans un terminal : `docker compose logs -f --no-log-prefix app-dev | grep -v /static/`.
2. Ouvrez http://localhost:3000 et cliquez sur un de vos documents.
3. Lisez les lignes qui défilent.

Ce que vous voyez, dans l'ordre :

- `GET /api/v1.0/users/me/` : l'interface demande qui vous êtes ;
- `GET /api/v1.0/config/` : les réglages publics (thème, IA, adresses) ;
- `GET /api/v1.0/documents/<id>/` : le document et vos capacités ;
- `GET /api/v1.0/users/me/` et `GET /api/v1.0/documents/<id>/abilities/`, deux
  fois, venant de l'adresse de yhub (`192.168.x.x`) : **yhub demande vos droits**
  avant d'ouvrir le websocket (chapitre 6) ;
- `POST /api/v1.0/documents/<id>/content-updated/ 204`, quelques secondes après une
  frappe : yhub prévient Django que le texte a changé.

Arrêtez avec Ctrl+C.

## Ce qu'il faut retenir

- `docker compose start` / `stop` : toujours sûrs.
- Jamais `make bootstrap`, `make demo`, `make resetdb`, `down` ni `down -v` sur cette
  installation.
- Administration en navigation privée ; `restart nginx` après avoir recréé le
  backend.
