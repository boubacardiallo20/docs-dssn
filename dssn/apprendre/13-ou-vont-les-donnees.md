# 13. Où vont les données

**Objectif :** savoir ce que Docs garde, à quel endroit et pour combien de temps.
Savoir aussi le sauvegarder, le restaurer et l'effacer pour de bon. Ce chapitre est
celui à relire avant toute mise en production : la plupart des points ci-dessous ne
sont pas dans la documentation officielle.

## Les sept endroits

Un document n'est pas rangé à un seul endroit. Ses droits, son texte, ses images et
la session de la personne qui l'écrit sont gardés par des programmes différents.

| Endroit | Programme | Ce qu'il garde | Où sur cet ordinateur | Taille (22/12/2026) |
|---|---|---|---|---|
| base `impress` | `postgresql` | comptes, documents (titre, arbre, lien), accès, invitations, commentaires, favoris, demandes d'accès | volume **anonyme** | 10 Mo |
| base `yhub` | `yhub-postgres` | le **texte** des documents (Yjs), ses versions, ses suppressions | volume `docs_yhub-pgdata` | 9,6 Mo |
| flux Valkey | `yhub-valkey` | les frappes récentes, en attente de compactage (quelques secondes) | volume `docs_yhub-valkey-data` (*appendonly*) | 17 Mo |
| seau `impress-media-storage` | `minio` | images et pièces jointes | `./data/media/` sur la clé | 70 Mo |
| seau `yhub-storage` | `minio` | gros morceaux du texte que yhub sort de sa base | `./data/media/` | 0,5 Mo |
| Redis | `redis` | sessions (12 h), files de tâches Celery, cache | volume **anonyme** | — |
| base `keycloak` | `kc_postgresql` | comptes de connexion et mots de passe (Keycloak) | volume **anonyme** | 0,2 Mo en sauvegarde |

Et deux endroits hors des serveurs :

- **le navigateur** : une copie de chaque document ouvert (IndexedDB), gardée
  30 jours, même après la déconnexion (chapitre 6) ;
- **Mailcatcher** : les courriels de développement, en mémoire, perdus à l'arrêt
  (chapitre 12).

Les clés qui signent les jetons entre Django et yhub sont dans `./data/jwt/`
(`private.pem`, `yhub-private.pem`). Les réglages propres à cet ordinateur, dont la
clé Albert, sont dans `env.d/development/*.local`. Ces deux dossiers sont ignorés par
git ([`.gitignore`](../../.gitignore) lignes 44 et 79) : ils ne partent jamais sur
GitHub, et donc ne sont sauvegardés nulle part si vous ne le faites pas.

Pour retrouver ces chiffres :

```bash
cd /media/impact01/KINGSTON1/RESEARCH/DOCS_DSSN/docs
for s in postgresql kc_postgresql redis yhub-postgres yhub-valkey minio; do
  echo "$s : $(docker inspect -f '{{range .Mounts}}{{.Type}} {{.Name}}{{.Source}} -> {{.Destination}}  {{end}}' $(docker compose ps -q $s))"
done
du -sh data/media/*
```

Un volume « anonyme » apparaît avec un nom de 64 caractères, sans `docs_` devant.

## Le piège du volume anonyme

Le fichier [`compose.yml`](../../compose.yml) ne déclare que deux volumes nommés
(lignes 365 à 367) : ceux de yhub. Les bases `impress` et `keycloak`, et Redis, sont
écrites dans des volumes **anonymes**, créés par l'image et liés au conteneur.

Conséquence :

| Commande | Effet sur la base `impress` |
|---|---|
| `docker compose stop` puis `start` | rien : même conteneur, même volume |
| `docker compose restart postgresql` | rien |
| `docker compose up -d` (conteneurs déjà là) | rien |
| `docker compose run …` (tests) | rien : le conteneur est recréé mais reprend le même volume (vu le 22/12/2026) |
| `docker compose down` puis `up` | **nouvelle base vide** ; l'ancienne reste dans un volume orphelin, qu'un `docker volume prune` efface |
| `docker compose down -v` | **tout est effacé**, yhub compris |

Si la base paraît vide après un `down`, ne lancez rien d'autre. Cherchez l'ancien
volume (`docker volume ls -f dangling=true`) : il contient encore les données. La
remise en place se fait à la main, au besoin avec de l'aide.

La correction durable serait de déclarer des volumes nommés pour `postgresql`,
`kc_postgresql` et `redis`. Elle touche un fichier officiel et demande de recopier la
base une fois : elle est notée dans les pistes ([`PISTES.md`](../PISTES.md),
feuille de route) et n'est pas faite.

## Combien de temps les choses restent

| Donnée | Durée | Réglage, code |
|---|---|---|
| document dans la corbeille | visible et restaurable **30 jours** | `TRASHBIN_CUTOFF_DAYS`, [`settings.py`](../../src/backend/impress/settings.py#L534), [`get_trashbin_cutoff`](../../src/backend/core/models.py#L71) |
| document après la corbeille | **pour toujours** (caché seulement) | aucune purge, voir plus bas |
| session | 12 heures | `SESSION_COOKIE_AGE`, [`settings.py`](../../src/backend/impress/settings.py#L760) |
| invitation | 7 jours | `INVITATION_VALIDITY_DURATION`, [`settings.py`](../../src/backend/impress/settings.py#L560) |
| versions d'un document | toutes, une par minute au plus | yhub (chapitre 6) |
| copie dans le navigateur | 30 jours sans ouverture | chapitre 6 |
| courriel de test | jusqu'à l'arrêt de Mailcatcher | — |
| compte | pour toujours | il n'y a pas de suppression de compte dans l'interface |

### La corbeille ne se vide jamais

Supprimer un document le met à la corbeille : Django note seulement une date
(`deleted_at`, [`soft_delete`](../../src/backend/core/models.py#L1685)). Passé
30 jours, le document disparaît de la corbeille, mais **rien n'est effacé** : la
ligne en base, le texte dans yhub et les fichiers dans MinIO restent. Aucune tâche
programmée ni aucune commande ne fait le ménage (Celery n'a pas de tâche périodique,
[`celery_app.py`](../../src/backend/impress/celery_app.py)).

Le 22/12/2026, la base comptait 88 documents supprimés sur 151, aucun de plus de
30 jours (l'installation date du 20/12).

```bash
docker compose exec -T postgresql psql -U dinum -d impress -tAc \
  "select count(*) filter (where deleted_at is not null) as supprimes,
          count(*) filter (where deleted_at < now() - interval '30 days') as perimes,
          count(*) as total from impress_document"
```

Pour une installation au Sénégal, il faut décider quoi faire de ces documents (loi
sénégalaise n° 2008-12 sur les données personnelles : ne pas garder plus longtemps
que nécessaire). Deux outils existent :

- [`clean_document`](../../src/backend/core/management/commands/clean_document.py),
  commande officielle : vide **un** document (garde son titre) et **efface pour de
  bon** toutes ses sous-pages, leurs fichiers dans MinIO et leur texte dans yhub. Elle
  refuse de tourner hors mode DEBUG sans `--force`.
- `Document.delete()` dans `python manage.py shell` : efface la ligne et ses
  dépendances en base. Le texte yhub et les fichiers restent : il faut les effacer à
  part (voir l'exercice).

Une vraie purge (tâche qui efface les documents périmés partout) reste à écrire. La
proposer à l'équipe officielle serait utile à tous (chapitre 15).

### Les fichiers ne suivent pas leurs documents

Un fichier téléversé reste dans MinIO quand on retire l'image du document, et quand
on supprime le document. Seul `clean_document` efface des fichiers. Et comme les
seaux sont versionnés, un fichier « effacé » garde ses anciennes versions (voir
l'exercice 2).

### Le texte ne suit pas non plus

La base `yhub` ne connaît pas Django. Un texte dont le document a disparu reste. Le
22/12/2026, 116 textes sur 259 n'avaient plus de document : documents de démonstration
effacés, et passages des tests d'intégration (chapitre 14).

## Sauvegarder

Il faut sauvegarder **cinq choses ensemble**, au même moment, sinon les droits et
les textes ne correspondent plus.

```bash
cd /media/impact01/KINGSTON1/RESEARCH/DOCS_DSSN/docs
D=~/sauvegardes/docs-$(date +%F-%H%M); mkdir -p "$D"; chmod 700 "$D"
# 1. les trois bases (Docs reste en marche : pg_dump donne une image cohérente)
docker compose exec -T postgresql    pg_dump -U dinum   -Fc impress  > "$D/impress.dump"
docker compose exec -T yhub-postgres pg_dump -U dinum   -Fc yhub     > "$D/yhub.dump"
docker compose exec -T kc_postgresql pg_dump -U impress -Fc keycloak > "$D/keycloak.dump"
# 2. les fichiers (images, pièces jointes, gros textes yhub)
tar -C data -czf "$D/media.tgz" media
# 3. les clés et les réglages locaux (contiennent des secrets)
tar -czf "$D/secrets.tgz" data/jwt env.d/development/*.local
ls -la "$D"
```

Le 22/12/2026 : 190 ko, 654 ko et 213 ko pour les trois bases.

Ce que ce n'est **pas** :

- Valkey n'est pas sauvegardé : il ne garde que les dernières secondes de frappe, que
  le compactage écrit dans `yhub` (10 s après la dernière frappe). Attendre une
  minute sans écrire avant de sauvegarder suffit.
- Redis n'est pas sauvegardé : les personnes devront seulement se reconnecter.
- `secrets.tgz` contient la clé Albert : ne le mettez ni sur GitHub ni dans un
  partage. Un disque chiffré, ou `gpg -c secrets.tgz`.

Une sauvegarde gardée sur la même clé USB que Docs ne protège pas d'une perte de la
clé. Copiez le dossier ailleurs.

## Restaurer

Le 22/12/2026, les deux sauvegardes `impress` et `yhub` ont été rechargées dans un
Postgres jetable, à côté, sans toucher au Docs en marche : 151 documents et
279 lignes de texte, comme l'original. C'est l'essai à refaire de temps en temps :
une sauvegarde jamais relue n'est pas une sauvegarde.

```bash
D=~/sauvegardes/docs-AAAA-MM-JJ-HHMM            # le dossier à vérifier
docker run -d --name essai-restauration-docs -e POSTGRES_PASSWORD=essai postgres:16
sleep 5
for b in impress yhub; do
  docker exec essai-restauration-docs createdb -U postgres $b
  docker exec -i essai-restauration-docs pg_restore -U postgres -d $b --no-owner < "$D/$b.dump"
done
docker exec essai-restauration-docs psql -U postgres -d impress -tAc "select count(*) from impress_document"
docker exec essai-restauration-docs psql -U postgres -d yhub    -tAc "select count(*) from yhub_ydoc_v1"
docker rm -f essai-restauration-docs
```

Comparez avec les mêmes comptes sur les vraies bases.

Remettre une sauvegarde **à la place** des données en marche efface ce qui a été écrit
depuis. Ce n'est pas un exercice : arrêter `app-dev`, `celery-dev` et `yhub`, vider
puis recharger les trois bases (`pg_restore --clean`), remettre `data/media`, puis
relancer. À faire seulement en cas de perte, et après une nouvelle sauvegarde de
l'état présent.

### Une copie à prêter

Pour donner une copie de la base à quelqu'un (tests de charge, essai d'une nouvelle
version), il faut d'abord retirer les données personnelles. La commande officielle
[`anonymize_database`](../../src/backend/core/management/commands/anonymize_database.py)
le fait, **de façon définitive**, et seulement sur une copie restaurée à part,
jamais sur la base en service : elle réécrit les noms, les adresses et le reste des
données personnelles. Elle n'a pas été essayée ici.

## La recherche

Sans moteur de recherche, la recherche cherche dans les **titres** seulement, dans la
base `impress`, sans tenir compte des accents ni des majuscules
([`_search_using_database`](../../src/backend/core/api/viewsets.py#L2003)). Elle ne
lit pas le texte des documents.

La recherche dans le texte passe par **Find**, un autre programme de La Suite
([`search.md`](../../documentation/search.md)). Il est éteint ici :
`SEARCH_INDEXER_CLASS` est vide ([`settings.py`](../../src/backend/impress/settings.py#L119),
ligne commentée dans `env.d/development/common`). Allumé, il enverrait une copie du
texte de chaque document à Find : un septième endroit à sauvegarder et à purger.

## Exercice 1 : compter ce qui reste après une suppression

Créez un document de test, supprimez-le, et voyez ce qui reste.

```bash
cd /media/impact01/KINGSTON1/RESEARCH/DOCS_DSSN/docs
bash dssn/bin/api.sh connexion webkit
ID=$(bash dssn/bin/api.sh post /documents/ '{"title":"Essai données"}' 2>/dev/null \
     | python3 -c "import sys, json; print(json.load(sys.stdin)['id'])")
echo $ID
# Ouvrez http://localhost:3000/docs/$ID/ en « E2E Webkit », tapez une phrase,
# attendez 15 s, puis :
bash dssn/bin/api.sh delete /documents/$ID/
docker compose exec -T postgresql psql -U dinum -d impress -tAc \
  "select title, deleted_at from impress_document where id='$ID'"
docker compose exec -T yhub-postgres psql -U dinum -d yhub -tAc \
  "select count(*) from yhub_ydoc_v1 where docid='$ID'"
```

Ce qu'on voit : la ligne Django avec une date de suppression, et le texte toujours
dans yhub (1 ligne). Résultat du 22/12/2026, identique.

Sans l'étape du navigateur, yhub compte 0 ligne : le texte n'est écrit qu'à la
première ouverture dans l'éditeur, pas à la création du document.

## Exercice 2 : effacer pour de bon

On efface le document de l'exercice 1, et lui seul. Regardez toujours avant
d'effacer : la première commande doit montrer « Essai données » et un propriétaire
« E2E Webkit ».

```bash
docker compose exec -T app-dev python manage.py shell -c "
from core.models import Document
d = Document.objects.get(id='$ID')
print(d.title, [a.user.full_name for a in d.accesses.all()])
"
# si c'est bien lui :
docker compose exec -T app-dev python manage.py shell -c "
from core.models import Document
print(Document.objects.get(id='$ID').delete())
"
docker compose exec -T yhub-postgres psql -U dinum -d yhub -c "
begin;
delete from yhub_ydoc_v1 where docid='$ID';
delete from yhub_ydoc_versions_v1 where docid='$ID';
delete from yhub_ydoc_tombstones_v1 where docid='$ID';
commit;"
# ses fichiers éventuels, dans data/media/impress-media-storage/$ID/
ls data/media/impress-media-storage/$ID 2>/dev/null
```

Résultat du 22/12/2026 : `(3, {'core.LinkTrace': 1, 'core.DocumentAccess': 1,
'core.Document': 1})` côté Django (le document, son accès propriétaire, la trace de
la visite), puis `DELETE 1` côté yhub. La ligne « 25 objects imported automatically »
que le shell affiche d'abord est normale.

S'il y a des fichiers, passez par MinIO plutôt que par le dossier : sur le disque,
chaque fichier est en fait un dossier MinIO (`xl.meta` dedans), et MinIO tient ses
propres registres dans `data/media/.minio.sys`.

Attention, les deux seaux sont **versionnés** ([`compose.yml`](../../compose.yml),
service `createbuckets`). Effacer un fichier dans la console MinIO ne fait qu'ajouter
une marque « effacé » : les anciennes versions restent sur le disque. Chaque pièce
jointe a d'ailleurs deux versions : l'envoi, puis la copie faite par le contrôle
antivirus (chapitre 8). Pour tout effacer, versions comprises :

```bash
docker compose run --rm -T --no-deps --entrypoint sh createbuckets -c "
  mc alias set impress http://minio:9000 impress password >/dev/null &&
  mc ls --versions --recursive impress/impress-media-storage/$ID/ &&
  mc rm --recursive --versions --force impress/impress-media-storage/$ID/"
```

La première commande `mc ls` montre ce qui va partir : vérifiez avant. Essayé le
22/12/2026 sur un document de test : 2 pièces jointes, 4 versions effacées, plus rien
dans `data/media`.

## Ce qu'il faut retenir

- Sept endroits côté serveur, plus le navigateur. Les droits sont dans Django, le
  texte dans yhub, les fichiers dans MinIO.
- `impress`, `keycloak` et Redis sont dans des volumes anonymes : pas de
  `docker compose down`.
- La corbeille cache, elle n'efface pas. Rien n'efface jamais tout seul.
- Sauvegarder les trois bases, `data/media`, `data/jwt` et les `*.local`, ensemble ;
  et vérifier en restaurant à côté.
