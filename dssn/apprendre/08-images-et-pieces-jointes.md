# 8. Images et pièces jointes

**Objectif :** savoir où vont les images et fichiers déposés dans un document, et
comment leur accès est contrôlé à chaque affichage.

Sources officielles : [`s3.md`](../../documentation/s3.md) et
[`architecture.md`](../../documentation/architecture.md), section « Attachments and
protected media ».

## L'envoi

Glisser une image dans l'éditeur appelle
`POST /api/v1.0/documents/<id>/attachment-upload/`
([`attachment_upload`](../../src/backend/core/api/viewsets.py#L2197)). Django :

1. vérifie le droit de **modifier** le document (`attachment_upload`, chapitre 5) ;
2. contrôle le fichier (`FileUploadSerializer`) : **10 Mo au plus**
   (`DOCUMENT_IMAGE_MAX_SIZE`), type lu dans les premiers octets du fichier et non
   d'après son nom ;
3. range le fichier dans MinIO, seau `impress-media-storage`, sous
   `<id du document>/attachments/<uuid>.<extension>`. Le nom d'origine n'est gardé
   que pour le téléchargement ;
4. note la clé dans la liste `attachments` du document : c'est cette liste qui dira,
   plus tard, qui peut le lire ;
5. lance l'analyse antivirus (`malware_detection.analyse_file`). Le fichier reste
   « en cours de traitement » jusqu'à la réponse ;
6. répond avec une adresse `media-check`, que l'interface interroge jusqu'à
   `"status": "ready"`.

Les fichiers dangereux ne sont pas refusés, mais marqués : un type de la liste
`DOCUMENT_UNSAFE_MIME_TYPES` (programmes, scripts, pages web, et tout fichier non
reconnu, `application/octet-stream`) reçoit `-unsafe` dans sa clé. Il est toujours
servi « en téléchargement », jamais affiché, et l'interface demande confirmation
avant de l'ouvrir.

**Antivirus :** ici, l'analyseur est factice
(`MALWARE_DETECTION_BACKEND=…DummyBackend`) et déclare tout sain. En production, il
faut un vrai service ([`INFRA.md`](../INFRA.md), section 2).

## La lecture : jamais en direct

Le seau MinIO est privé. Une image s'affiche par `http://localhost:8083/media/<clé>`,
et Nginx ne la sert qu'après avoir demandé à Django
([`default.conf`](../../docker/files/etc/nginx/conf.d/default.conf)) :

```mermaid
sequenceDiagram
  actor N as Navigateur
  participant X as Nginx :8083
  participant D as Django
  participant M as MinIO
  N->>X: GET /media/<clé> (cookie)
  X->>D: sous-requête /media-auth (X-Original-URL)
  D->>D: quel document a cette clé ? la personne peut-elle le lire ?
  D-->>X: 200 + en-têtes signés pour CE fichier seulement
  X->>M: GET avec ces en-têtes
  M-->>N: le fichier, avec Content-Security-Policy: default-src 'none'
```

Django ([`media_auth`](../../src/backend/core/api/viewsets.py#L2349)) retrouve le
document par la clé (index sur `attachments`), vérifie la capacité `media_auth`
(lire), puis signe une autorisation S3 valable pour ce seul fichier. Une adresse
d'image copiée ne donne donc rien à quelqu'un qui n'a pas le droit de lire le
document. L'en-tête `Content-Security-Policy: default-src 'none'` empêche un
fichier HTML piégé de lancer du code.

Cette sous-requête a lieu **pour chaque image affichée** : un backend lent se voit
d'abord là. C'est aussi pourquoi Nginx doit être redémarré après la recréation du
backend (chapitre 2).

## Exercice : envoyer une image et la lire

Avec le document d'essai du chapitre 5 (`ID`, lien « Connecté » en lecture) :

```bash
cd /media/impact01/KINGSTON1/RESEARCH/DOCS_DSSN/docs
A="bash dssn/bin/api.sh"
python3 -c "
import zlib, struct
w, h = 40, 20
raw = b''.join(b'\x00' + bytes([0, 133, 63]) * w for _ in range(h))
c = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
open('/tmp/vert.png', 'wb').write(b'\x89PNG\r\n\x1a\n' + c(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + c(b'IDAT', zlib.compress(raw)) + c(b'IEND', b''))"
$A envoyer /documents/$ID/attachment-upload/ /tmp/vert.png
$A get "/documents/$ID/media-check/?key=…"        # la clé rendue : "status": "ready", "file": "/media/…"
```

Puis, avec la clé (`K`, sans `/media/`) :

```bash
R=${XDG_RUNTIME_DIR:-/tmp}
curl -s -o /dev/null -w '%{http_code}\n' -b $R/docs-dssn-webkit.cookies  localhost:8083/media/$K   # 200
curl -s -o /dev/null -w '%{http_code}\n' -b $R/docs-dssn-firefox.cookies localhost:8083/media/$K   # 200 (lecteur par le lien)
curl -s -o /dev/null -w '%{http_code}\n'                                  localhost:8083/media/$K   # 403
curl -s -o /dev/null -w '%{http_code}\n' localhost:9000/impress-media-storage/$K                    # 403
```

Résultats du 22/12/2026, dans cet ordre : 200, 200, 403, 403. Repassez le lien en
« Privé » (`link-configuration`, `"link_reach": "restricted"`) : firefox reçoit alors
403 lui aussi.

Deux refus à essayer :

- un fichier de plus de 10 Mo : `400 "File size exceeds the maximum limit of 10 MB."` ;
- un fichier `.html` : accepté, mais sa clé se termine par `-unsafe.html`.

## Un défaut du code officiel (constaté le 22/12/2026)

À l'envoi, Django demande à MinIO de servir les fichiers « dangereux » et ceux qui ne
sont pas des images **en téléchargement**, sous leur nom d'origine (en-tête
`Content-Disposition`, [`viewsets.py`, lignes 2226 à 2244](../../src/backend/core/api/viewsets.py#L2226)).
Mais quand l'antivirus déclare le fichier sain, le rappel
[`malware_detection_callback`](../../src/backend/core/malware_detection.py#L17)
recopie l'objet sur lui-même pour noter `status: ready`, avec
`MetadataDirective="REPLACE"`, en ne gardant que le type. **L'en-tête de
téléchargement est perdu.**

Vérifié : le fichier `-unsafe.html` de l'exercice est servi en `text/html`, sans
`Content-Disposition`, et `mc stat` ne montre plus l'en-tête dans MinIO.
Conséquences :

- un PDF ou un fichier HTML s'ouvre dans le navigateur au lieu d'être téléchargé, et
  perd son nom d'origine ;
- aucun script ne s'exécute pour autant : Nginx ajoute
  `Content-Security-Policy: default-src 'none'`, et la réponse porte `X-Content-Type-Options:
  nosniff`.

Le défaut est toujours dans `upstream/main`. La correction tient en une ligne
(recopier aussi `ContentDisposition` lu par `head_object`). C'est une correction
utile à tous, à proposer au projet officiel par une petite branche partie
d'`upstream/main` ([`README.md`](../README.md), « Pull requests »). Rien n'a été
modifié ici.

## Où sont les fichiers sur le disque

MinIO range ses données dans `data/media/`, **sur la clé KINGSTON** (lien direct
`./data/media:/data` dans [`compose.yml`](../../compose.yml)) : 218 Mo le 22/12/2026.
Débrancher la clé pendant que Docs tourne casse l'affichage des images. Sauvegarder
Docs veut dire sauvegarder aussi ce dossier (chapitre 13).

Pour parcourir les fichiers : console MinIO, http://localhost:9001
(`impress` / `password`), seau `impress-media-storage`. Le seau est versionné : un
fichier remplacé garde ses anciennes versions.

## Ce qu'il faut retenir

- Envoi : droit de modifier, 10 Mo, type lu dans le fichier, antivirus (factice ici).
- Lecture : toujours par Nginx, après une question à Django, pour chaque image.
- Une adresse d'image ne vaut rien sans le droit de lire le document.
- Les fichiers sont sur la clé USB, dans `data/media/`.
