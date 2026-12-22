# 16. Dépannage

**Objectif :** trouver la cause d'une panne avec méthode, et reconnaître les pannes
déjà rencontrées ici. La page officielle
[`troubleshoot.md`](../../documentation/troubleshoot.md) ne traite que de Windows
(fins de ligne, rechargement des fichiers) ; ce chapitre traite de notre
installation.

## La méthode, en quatre questions

Avant de changer quoi que ce soit, répondre à ces quatre questions dans l'ordre.
Aucune ne modifie rien.

**1. Tout tourne-t-il ?**

```bash
cd /media/impact01/KINGSTON1/RESEARCH/DOCS_DSSN/docs
docker compose ps --format '{{.Service}}\t{{.Status}}'
```

15 programmes doivent être `Up` (chapitre 1), dont 7 avec `(healthy)`. Un `Exited`
ou un `(unhealthy)` désigne le coupable. `createbuckets` est normalement arrêté : il
crée les seaux MinIO au démarrage, puis s'arrête.

**2. Qui répond ?** Les vérifications du chapitre 2 (« Savoir si tout va bien »), de
haut en bas : Django, yhub, Keycloak, puis une connexion complète avec
`bash dssn/bin/api.sh connexion webkit`. La première qui échoue situe la panne.

**3. Que disent les messages ?**

```bash
docker compose logs --since 10m app-dev | grep -E ' 5[0-9][0-9] |Error|Traceback' | tail -20
docker compose logs --since 10m yhub nginx celery-dev | grep -iE 'error|fail|refused' | tail -20
```

Une erreur 500 dans Docs a toujours sa cause complète (le *Traceback* Python) dans
les messages de `app-dev`. La dernière ligne du Traceback est la plus utile.

**4. Qu'est-ce qui a changé ?** Un réglage (`env.d/…`), une mise à jour, un
conteneur recréé, une clé expirée. `git status` et `git log -3` montrent les
changements du code.

## Les pannes rencontrées ici

### Les images ne s'affichent plus (erreur 500), mais l'envoi marche

- **Cause :** `app-dev` a été recréé et a changé d'adresse interne ; Nginx garde
  l'ancienne.
- **Signe :** `docker compose logs nginx` montre « Connection refused » sur
  `media-auth`.
- **Remède :** `docker compose restart nginx`. À faire après chaque
  `up --force-recreate app-dev` (chapitre 2).

### L'IA répond par une erreur

- **Cause la plus probable : la clé Albert a expiré.** Elle est valable jusqu'au
  **31/12/2026**.
- **Signe :** une erreur 500 sur `ai-transform` ou `ai-translate`, et dans les
  messages de `app-dev` : `openai.AuthenticationError`, code 401. Ce cas a été
  reproduit le 22/12/2026, à part, avec une fausse clé : Albert répond 401, et Docs
  ne rattrape pas cette erreur.
- **Remède :** une nouvelle clé dans `OPENAI_SDK_API_KEY` de
  `env.d/development/common.local`, puis
  `docker compose up -d --force-recreate app-dev celery-dev && docker compose restart nginx`.
  La même clé sert aux autres projets (Meet, Conversations, la passerelle) : la
  changer partout.

Autres causes (chapitre 10) :

| Signe | Cause |
|---|---|
| 429 | limite de débit : 3 par minute par personne, 5 par minute par document |
| 403 | la personne n'est pas éditrice, ou le lien ne permet pas l'IA (`AI_ALLOW_REACH_FROM`) |
| 400 `AI feature is not enabled.` | `AI_FEATURE_ENABLED` éteint |
| 400 sur `ai-translate` | langue hors de la liste DSSN (chapitre 11) |

### L'import d'un fichier Markdown ou Word échoue (500)

- **Cause :** le fichier est envoyé avec un type générique
  (`application/octet-stream`) au lieu de `text/markdown` ou du type Word. Le
  convertisseur y-provider répond 400, Django transforme cela en 500 (chapitre 9).
- **Signe :** dans les messages de `app-dev`, l'appel à y-provider en échec.
- **Remède :** depuis l'interface, rien à faire (le navigateur donne le bon type).
  Par l'API : préciser le type, comme le fait `bash dssn/bin/api.sh envoyer`.

### La connexion redemande toujours le mot de passe

- **Cause :** le réglage officiel demande à Keycloak le niveau de sécurité français
  `eidas1`, que notre Keycloak ne connaît pas.
- **Remède :** `OIDC_AUTH_REQUEST_EXTRA_PARAMS={}` dans `common.local` (déjà fait,
  chapitre 12).

### Se connecter à l'administration déconnecte de Docs

- **Cause :** les deux partagent le même cookie de session sur `localhost`.
- **Remède :** ouvrir l'administration (http://localhost:8071/admin) en navigation
  privée (chapitre 2).

### Un document reste « hors ligne » ou ne se met pas à jour chez l'autre

Vérifier dans l'ordre :

1. `curl -s localhost:3002/collaboration/ready/v1` : `"postgres":"ok","redis":"ok"`.
   Sinon, `yhub-postgres` ou `yhub-valkey` est en panne.
2. Les messages de yhub (lecture du JSON au chapitre 2) : la connexion de la personne
   et ses droits (`"ydoc":"-ru-"` pour un éditeur : lire et modifier ; `"-r--"` pour un lecteur).
3. Les droits eux-mêmes : un lecteur ne peut pas écrire, c'est normal (chapitre 5).

Sans websocket, l'interface passe en relève toutes les 10 secondes (chapitre 6) :
l'écriture marche encore, en plus lent.

### Les courriels n'arrivent pas

En développement, aucun courriel ne sort : tous sont attrapés par Mailcatcher,
http://localhost:1081 (chapitre 12). S'il est vide, regarder `celery-dev` : les
courriels partent par une tâche de fond.

```bash
docker compose logs --since 30m celery-dev | grep -E 'send_.*mail|failed'
```

### Après un redémarrage, la base est vide

- **Cause :** `docker compose down` (ou `make bootstrap`, `make demo`,
  `make resetdb`). La base `impress` est dans un volume anonyme (chapitre 13).
- **À faire :** ne rien relancer. `docker volume ls -f dangling=true` : l'ancien
  volume y est encore, tant que personne n'a lancé `docker volume prune`. Puis
  restaurer à partir de la sauvegarde la plus récente (chapitre 13).

### Un script refuse de se lancer (« Permission denied »)

- **Cause :** le dépôt est sur une clé formatée en exFAT, qui ne garde ni les droits
  d'exécution ni les liens symboliques ([`dssn/README.md`](../README.md), section
  « Disque exFAT »).
- **Remède :** `bash dssn/bin/le-script.sh` au lieu de `./dssn/bin/le-script.sh`.

### Un port est déjà pris

```bash
ss -ltnp | grep -E ':(3000|8071|8083|9000|9001|1081|15432|4000|3002|8080) '
```

Docs utilise ces ports. Les autres projets de cet ordinateur aussi ont les leurs
(Meet 3100, Dictaphone 3300, Conversations 3400, passerelle 3500 à 3502) : ils ne se
chevauchent pas. Le serveur `senplanning-base`, qui tourne aussi ici, utilise le
5433 : ne pas l'arrêter.

### Les tests backend échouent en grand nombre

Utiliser `bash dssn/bin/tests-backend.sh`, pas `bin/pytest` seul : nos réglages de
développement font échouer des tests officiels (chapitre 14).

### Une modification de l'interface ne s'affiche pas

`frontend-development` recompile à chaque enregistrement (11 s mesurées au
chapitre 7). Si rien ne change :

- `docker compose logs --since 2m frontend-development` : une erreur de compilation
  s'y affiche ;
- recharger la page sans cache (Ctrl+Maj+R) ;
- une modification d'un fichier `env.d/…` ne suffit pas : il faut recréer le
  conteneur concerné.

## Lenteur et mémoire

Docs de développement occupe environ **5,2 Go** de mémoire ici (mesure du
22/12/2026, `docker stats --no-stream`). La page officielle
[`system-requirements.md`](../../documentation/system-requirements.md) demande 8 Go
pour un poste de développement, 32 Go pour une production jusqu'à 100 personnes
connectées en même temps.

| Programme | Mémoire |
|---|---|
| `celery-dev` | 2,15 Go |
| `frontend-development` | 0,9 Go |
| `keycloak` | 0,76 Go |
| `minio`, `app-dev`, `y-provider`, `yhub` | 0,26 à 0,29 Go chacun |
| les autres | moins de 0,15 Go chacun |

`celery-dev` est le plus gros parce que rien ne limite son nombre de processus :
Celery en lance un par cœur du processeur, soit **20** ici
([`compose.yml`](../../compose.yml), service `celery-dev` : pas de `--concurrency`).
Pour le développement, 2 suffiraient. Le changer touche un fichier officiel : c'est
noté comme piste, pas fait.

```bash
docker stats --no-stream --format '{{.Name}}\t{{.MemUsage}}\t{{.CPUPerc}}' | grep '^docs-'
```

Pour mesurer une installation de production :

- [`metrics.md`](../../documentation/metrics.md) : des mesures Prometheus pour le
  backend, éteintes par défaut (`PROMETHEUS_METRICS_ENABLED`, avec une clé
  obligatoire) ; yhub a les siennes
  ([`src/yhub-server/README.md`](../../src/yhub-server/README.md)) ;
- [`load-testing.md`](../../documentation/load-testing.md) : les outils de test de
  charge (`src/loadtest/`). **Jamais contre une installation en service** : ils
  créent, écrivent et effacent des documents. Seulement sur une copie, avec des
  données anonymisées (commande `anonymize_database`, chapitre 13).

## Une erreur de la documentation officielle

[`AGENTS.md`](../../AGENTS.md) dit que la base de yhub est joignable sur
`localhost:5433`. Ce n'est pas le cas ici : [`compose.yml`](../../compose.yml) ne
publie aucun port pour `yhub-postgres`, et le 5433 est pris par `senplanning-base`.
Pour lire cette base :

```bash
docker compose exec yhub-postgres psql -U dinum -d yhub
```

## Où demander de l'aide

- Les tickets du projet officiel : https://github.com/suitenumerique/docs/issues
  (chercher avant d'écrire, en anglais).
- Le salon Matrix de La Suite, indiqué dans le [`README.md`](../../README.md) du
  dépôt.
- Pour un ticket : la version (`v6.2.0`), la commande, le message d'erreur complet,
  et ce qui a changé avant la panne. Jamais de clé, de mot de passe ni de document
  réel.

## Ce qu'il faut retenir

- Quatre questions avant d'agir : tout tourne ? qui répond ? que disent les
  messages ? qu'est-ce qui a changé ?
- Une erreur 500 a toujours son explication dans `docker compose logs app-dev`.
- Les pannes connues : Nginx après recréation, clé Albert (31/12/2026), type de
  fichier à l'import, cookie partagé avec l'administration, volume anonyme.
