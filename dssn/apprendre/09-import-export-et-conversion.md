# 9. Import, export et conversion

**Objectif :** savoir quel programme convertit quoi, quand on importe un fichier,
quand on exporte un document, et quand une autre application lit son texte.

Sources officielles : [`format_conversion.md`](../../documentation/format_conversion.md)
et [`architecture.md`](../../documentation/architecture.md), section « Conversion,
import and export ».

## Trois convertisseurs, trois endroits

| Qui | Où il tourne | Ce qu'il fait |
|---|---|---|
| **y-provider** (`y-provider-development-converter`) | serveur, sans état | Markdown ↔ blocs ↔ Yjs ↔ HTML ↔ JSON : le seul qui connaît à la fois Yjs et le schéma de BlockNote |
| **Docspec** (`docspec`) | serveur, sans état | `.docx` → blocs BlockNote |
| **Les exportateurs BlockNote « XL »** | **le navigateur** | blocs → PDF, Word (`.docx`), ODT |

## Importer

Menu « Nouveau » → « Importer un document (.docx ou .md) », ou `POST /api/v1.0/documents/` avec
un fichier. Extensions permises : `.docx` et `.md`
(`CONVERSION_FILE_EXTENSIONS_ALLOWED`), 20 Mo au plus
(`CONVERSION_FILE_MAX_SIZE`).

```mermaid
flowchart LR
  F[".docx"] -->|"POST /conversion"| DS["Docspec"] -->|"blocs JSON"| YP
  M[".md"] --> YP["y-provider<br/>POST /api/convert/"]
  YP -->|"mise à jour Yjs (binaire)"| DJ["Django"]
  DJ -->|"create-ydoc"| YH["yhub"]
```

Le code : [`_apply_uploaded_file_conversion`](../../src/backend/core/api/viewsets.py#L770)
appelle [`Converter`](../../src/backend/core/services/converter_services.py),
qui passe par Docspec pour un `.docx`, puis toujours par y-provider. Le titre du
document devient le nom du fichier.

**Le type du fichier compte.** y-provider choisit sa lecture d'après l'en-tête
`Content-Type` ([`convertHandler.ts`](../../src/frontend/servers/y-provider/src/handlers/convertHandler.ts)).
Un `.md` envoyé comme `application/octet-stream` est lu comme du Yjs, refusé
(`400 Invalid content`), et Django renvoie alors une **erreur 500** au lieu d'un
message clair. Le navigateur envoie toujours le bon type ; c'est un piège pour les
scripts (chapitre 3).

Docspec expose une API **sans mot de passe** : en production, il doit rester sur un
réseau privé. Ici, il écoute sur le port 4000 de tout le réseau local (chapitre 1).

## Exporter

Menu « … » → « Télécharger » : la fenêtre « Exporter » propose PDF, Word (`.docx`),
ODT, Markdown et HTML (ces deux derniers dans un `.zip`, avec les images). **Tout se
fait dans le navigateur** ([`useExportXL.tsx`](../../src/frontend/apps/impress/src/features/docs/doc-export/hooks/useExportXL.tsx),
lignes 59, 89 et 102) : l'interface prend les blocs de l'éditeur, les passe à
l'exportateur, et propose le fichier. Le serveur ne fait rien, sauf servir les images
(par `/media/`, chapitre 8).

Conséquences :

- un export est aussi rapide que l'ordinateur de la personne ; un très gros document
  peut être lent sur une machine faible ;
- chaque type de bloc doit avoir sa « traduction » dans chaque format
  (`mappingPDF.ts`, `mappingDocx.tsx`, `mappingODT.ts`, et les dossiers
  `blocks-mapping/`, `inline-content-mapping/`) ;
- PDF, Word et ODT viennent des paquets BlockNote **GPL** (chapitre 1). Une interface
  construite avec `PUBLISH_AS_MIT=true` n'a pas ces exports
  ([`hooks/index.ts`](../../src/frontend/apps/impress/src/features/docs/doc-export/hooks/index.ts), ligne 10).

Nos ajouts passent par là : page de garde, sommaire et numérotation des pages
(chapitre 11, [`PAGE-DE-GARDE.md`](../PAGE-DE-GARDE.md), sections 2, 6 et 7). La case
« Numéroter les pages » est notre ajout dans
[`ModalExport.tsx`](../../src/frontend/apps/impress/src/features/docs/doc-export/components/ModalExport.tsx).

Limite connue : l'arabe s'écrit bien dans l'éditeur, mais l'export PDF n'a pas la
police, et l'export Word inverse le sens des paragraphes
([`PISTES.md`](../PISTES.md), section 1).

## Lire le texte depuis une autre application

`GET /api/v1.0/documents/<id>/formatted-content/?content_format=markdown` (ou `html`,
`json`). Django ([`formatted_content`](../../src/backend/core/api/viewsets.py#L2779))
demande le texte à yhub, le fait convertir par y-provider, et le rend. C'est ce
qu'utilisent l'IA (chapitre 10) et Conversations (chapitre 12).

## La confiance entre Django et y-provider

Django signe un jeton de courte durée, d'audience « y-provider », avec sa clé privée
([`YdocConverter.auth_header`](../../src/backend/core/services/converter_services.py)).
y-provider le vérifie avec la clé publique que Django publie sur `/api/v1.0/jwks`.
Aucun mot de passe partagé.

## Exercice 1 : importer un fichier Word

```bash
cd /media/impact01/KINGSTON1/RESEARCH/DOCS_DSSN/docs
python3 - <<'EOF'
import docx                                    # paquet python-docx, présent ici
d = docx.Document(); d.add_heading('Essai guide — Word', 1)
p = d.add_paragraph('Un paragraphe avec '); p.add_run('du gras').bold = True
t = d.add_table(rows=2, cols=2)
for (i, j), v in {(0, 0): 'A', (0, 1): 'B', (1, 0): '1', (1, 1): '2'}.items(): t.cell(i, j).text = v
d.save('/tmp/essai.docx')
EOF
bash dssn/bin/api.sh envoyer /documents/ /tmp/essai.docx           # HTTP 201
bash dssn/bin/api.sh get "/documents/<id>/formatted-content/?content_format=markdown"
```

Résultat le 22/12/2026, en 0,4 seconde : le titre, le gras et le tableau sont
repris. Des puces créées par `python-docx` (style « List Bullet ») sont arrivées en
simples paragraphes : avant de promettre l'import des listes, essayer avec de vrais
fichiers de l'administration.

## Exercice 2 : lire le même texte en trois formats

```bash
for f in markdown html json; do
  bash dssn/bin/api.sh get "/documents/<id>/formatted-content/?content_format=$f" | head -c 300; echo
done
```

Le JSON est la liste des blocs BlockNote : c'est le format le plus fidèle, celui à
utiliser pour un traitement automatique.

## Exercice 3 : exporter en PDF

Dans l'interface, ouvrez le document importé, menu « … » → « Télécharger », format
PDF, bouton « Télécharger ». Pendant ce temps, `docker compose logs -f app-dev` ne
montre aucune requête d'export. Vérifié le 22/12/2026 avec un navigateur automatisé :
le fichier `essai.docx.pdf` (1 page) est arrivé, et le backend n'a rien reçu d'autre
que l'ouverture du document.

Effacer les documents importés : `bash dssn/bin/api.sh delete /documents/<id>/`.

## Ce qu'il faut retenir

- y-provider pour tout ce qui touche Yjs ; Docspec pour le `.docx` ; le navigateur
  pour PDF, Word et ODT.
- Import : `.md` et `.docx`, 20 Mo ; le bon `Content-Type` est indispensable.
- Exports dans le navigateur, sous licence GPL ; chaque bloc doit savoir s'exporter.
- `formatted-content` rend le texte à toute application autorisée.
