# 11. Nos ajouts DSSN

**Objectif :** savoir comment nos ajouts se branchent sur Docs sans le casser, où est
le code de chacun, et quelle note le décrit.

Le registre officiel de nos modifications est [`MODIFS.md`](../MODIFS.md). Ce
chapitre explique **comment** elles tiennent ensemble.

## La règle : ajouter plutôt que modifier

Un fichier neuf ne crée jamais de conflit quand Docs sort une nouvelle version. Un
fichier d'origine modifié peut en créer. Donc :

- tout le code neuf va dans des dossiers à nous ;
- quand il faut toucher un fichier d'origine, on y ajoute le moins possible, marqué
  `DSSN`, et on le note dans `MODIFS.md`.

```bash
cd /media/impact01/KINGSTON1/RESEARCH/DOCS_DSSN/docs
bash dssn/bin/modifs-upstream.sh        # fichiers d'origine modifiés : 16 le 22/12/2026
grep -rn "DSSN" src/frontend/apps/impress/src/features/docs | head
```

## Côté serveur : l'application `dssn_docs`

Le dossier [`src/backend/dssn_docs/`](../../src/backend/dssn_docs) est une application
Django à part. Elle s'active **sans toucher aux réglages d'origine**, par une seule
variable : `DJANGO_SETTINGS_MODULE=dssn_docs.settings` (dans
`env.d/development/common.local`).

### Comment elle se greffe

[`dssn_docs/settings.py`](../../src/backend/dssn_docs/settings.py) relit chaque classe
de réglages de Docs (`Development`, `Test`, `Production`…) et en crée une copie qui en
hérite ([`_deriver`](../../src/backend/dssn_docs/settings.py#L80)), avec en plus :

- `dssn_docs` dans `INSTALLED_APPS` ;
- `ROOT_URLCONF = "dssn_docs.urls"` : nos adresses, puis toutes celles de Docs ;
- les réglages de la dictée (`DSSN_DICTEE_*`) et sa limite de débit.

Une mise à jour de Docs qui change ses réglages est donc reprise automatiquement.

[`dssn_docs/urls.py`](../../src/backend/dssn_docs/urls.py) ajoute deux adresses
(`/api/v1.0/dssn/config/` et `/api/v1.0/dssn/documents/<id>/dictee/`), puis **relit
la liste d'origine à chaque lecture**.

> **Corrigé le 22/12/2026 en écrivant ce guide.** L'ancienne version copiait la liste
> d'origine une fois pour toutes. Les tests officiels de Docs rechargent cette liste
> après avoir changé un réglage ; notre copie figée leur servait les anciennes
> adresses. Résultat : 49 tests de l'API externe en échec, sans panne réelle.
> Maintenant, `urlpatterns` est calculé à la demande (fonction `__getattr__` du
> module), et ces tests passent (chapitre 14).

### Ce qu'elle apporte

| Ajout | Fichiers | Note |
|---|---|---|
| page d'administration **Réglages de l'instance** : chaque réglage, sa variable, sa source, secrets masqués | `admin.py`, `reglages.py`, `models.py` (modèle sans table, pour la permission `view_reglage`), `templates/` | [`README.md`](../README.md) |
| menu **Traduire** réduit à 15 langues, wolof ajouté | [`langues.py`](../../src/backend/dssn_docs/langues.py) ([`appliquer_langues_traduction`](../../src/backend/dssn_docs/langues.py#L140)) | [`IA.md`](../IA.md), section 4 |
| **dictée vocale** : contrôle de l'audio, quotas en minutes, transcription par Albert (`whisper-large-v3`) | `dictee.py`, `views.py` ([`DicteeView`](../../src/backend/dssn_docs/views.py#L41)), `serializers.py`, `throttling.py` | [`DICTEE.md`](../DICTEE.md) |
| réglages publics de nos ajouts pour l'interface | `views.py` ([`ConfigDssnView`](../../src/backend/dssn_docs/views.py#L21)) | — |
| icônes du thème | [`theme.json`](../../src/backend/dssn_docs/theme.json) | [`THEME.md`](../THEME.md) |
| 99 tests | [`tests/`](../../src/backend/dssn_docs/tests) | chapitre 14 |

## Côté interface : `features/dssn/`

Tout est dans [`src/frontend/apps/impress/src/features/dssn/`](../../src/frontend/apps/impress/src/features/dssn) :

| Dossier | Ajout | Branché dans (fichier d'origine, lignes marquées `DSSN`) | Note |
|---|---|---|---|
| `dictee/` | enregistreur, découpage aux silences, menu « / » « Dictée vocale » | `BlockNoteEditor.tsx` (`<DicteeDSSN>`), `BlockNoteSuggestionMenu.tsx` | [`DICTEE.md`](../DICTEE.md) |
| `page-garde/` | page de garde officielle (modèle ministère), menu « / » « Modèles officiels » | `BlockNoteEditor.tsx` (schéma), `BlockNoteSuggestionMenu.tsx`, `mappingPDF/Docx/ODT`, `InlineNodeCommentsExtension.ts` | [`PAGE-DE-GARDE.md`](../PAGE-DE-GARDE.md) |
| `sommaire/` | sommaire automatique (`/sommaire`) | schéma et exports, par la page de garde | `PAGE-DE-GARDE.md`, section 6 |
| `numerotation/` | case « Numéroter les pages » à l'export | `ModalExport.tsx`, `useExportXL.tsx` | `PAGE-DE-GARDE.md`, section 7 |
| `theme/` | couleurs du Sénégal, icônes, illustration | `cunningham.ts`, `globals.css`, `HomeBanner.tsx`, `HeaderIcon.tsx` | [`THEME.md`](../THEME.md) |
| `traductions.ts` | ajoute nos textes aux traductions de Docs | appelé par chaque ajout | chapitre 7 |

Et dans le convertisseur :
[`y-provider/src/blockSpecs/PageDeGarde.ts`](../../src/frontend/servers/y-provider/src/blockSpecs/PageDeGarde.ts),
car un bloc inconnu du convertisseur casserait l'import, l'IA et `formatted-content`
(chapitre 7, « trois endroits »).

## Les réglages

| Ligne | Fichier | Effet |
|---|---|---|
| `DJANGO_SETTINGS_MODULE=dssn_docs.settings` | `common.local` (hors git) | active `dssn_docs` |
| `DSSN_DICTEE_ENABLED=True` | `common.local` | allume la dictée (éteinte par défaut) |
| `FRONTEND_THEME=dssn` | `common` (suivi) | thème vert |
| `THEME_CUSTOMIZATION_FILE_PATH=/app/dssn_docs/theme.json` | `common` (suivi) | icônes |

Retirer les deux lignes de `common` remet l'apparence de Docs ; retirer
`DJANGO_SETTINGS_MODULE` désactive tout le côté serveur. Dans les deux cas : recréer
le backend (chapitre 2).

## Exercice : voir chaque ajout

```bash
curl -s localhost:8071/api/v1.0/dssn/config/        # {"dictee": {"active": true, "langues": ["fr"], …}}
curl -s localhost:8071/api/v1.0/config/ | python3 -c "import sys, json; print(json.load(sys.stdin)['FRONTEND_THEME'])"   # dssn
```

Dans le navigateur :

1. http://localhost:8071/admin/dssn_docs/reglage/ (navigation privée,
   `admin@example.com` / `admin`) : la page des réglages. Cherchez `OPENAI` : la clé
   est remplacée par un badge « secret ».
2. Dans un document, tapez `/` : « Dictée vocale » et « Modèles officiels » sont dans
   la liste. Tapez `/sommaire` : le bloc sommaire.
3. Menu « … » → « Télécharger » : la case « Numéroter les pages ».

## Ce qu'il faut retenir

- Serveur : une application à part, activée par une variable, qui hérite de tous les
  réglages d'origine.
- Interface : un dossier à part, branché par quelques lignes marquées `DSSN` dans
  16 fichiers d'origine.
- Un bloc ajouté se déclare aussi dans y-provider et dans chaque export.
- Chaque ajout a sa note : `DICTEE.md`, `PAGE-DE-GARDE.md`, `THEME.md`, `IA.md`.
