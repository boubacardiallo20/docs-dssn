# Page de garde officielle

Modèle de page de garde d'un document de l'administration sénégalaise, construit
avec les éléments du DSSN (drapeau, filets tricolores, bande de pied) sur la
mise en page des rapports du ministère des Finances et du Budget.

## 1. Utilisation

Dans un document, taper `/` puis « garde » (ou « couverture », « modèle »,
« officiel »), groupe **Modèles officiels**, entrée **Page de garde —
ministère** : la page de garde est insérée et le curseur est placé sur le nom
du ministère.

![Menu « / »](images/garde-1-menu.png)

- Chaque zone est du **texte ordinaire de Docs** : gras, italique, liens,
  barre de mise en forme, menu `/`, dictée vocale… La mise en forme du modèle
  (taille, capitales, cadre, position) est appliquée par la zone.
- **Entrée** va à la ligne *dans* la zone (titre sur deux lignes, sous-titre) ;
  **Retour arrière** au début d'une zone ne la transforme pas en paragraphe.
- **Flèches haut/bas** passent d'une zone à l'autre, même vide.
- Le **cadre** contient d'office le titre du document : renommer le document
  met la page de garde à jour. Le texte ajouté autour (par exemple « Au 31 mars
  2026 » à la ligne) est libre.
- **Logo** : survoler le drapeau → « Changer le logo » (image téléversée comme
  les images de Docs, après analyse du serveur) ou « Drapeau » pour revenir au
  drapeau.
- La page de garde est précédée d'un saut de page si elle n'est pas en tête du
  document, et suivie d'un saut de page puis d'un paragraphe vide pour la suite.
- En lecture seule, les zones vides et les boutons du logo ne s'affichent pas.

![Dans l'éditeur, avec un logo](images/garde-2-editeur.png)

## 2. Exports

| Format | Rendu |
|---|---|
| PDF | positions en points du modèle (A4, marges 48 pt de Docs), drapeau dessiné en Typst, double cadre, bande tricolore en pied de page |
| Word | paragraphes centrés, drapeau en image, titre dans un tableau à double bordure |
| ODT | styles de paragraphe par zone, drapeau en image, titre encadré d'une double bordure |

![PDF](images/garde-3-pdf.png)

![Word et ODT (ouverts dans LibreOffice)](images/garde-4-word-odt.png)

Points techniques :

- L'exporteur PDF de Docs enveloppe chaque bloc dans
  `#block(inset: (top: 6.9pt, bottom: 6.9pt))[…]` avec un espacement des blocs
  à 0. Dans un conteneur, Typst **refuse `#pagebreak`** et **ignore `above:`** :
  le saut de page est donc un vrai bloc « saut de page » de Docs, et l'écart
  du modèle est un `#v()` diminué des 13,8 pt déjà présents (`ECART_DOCS`).
- `place()` se repère sur le bloc qui l'entoure : la bande de pied est placée
  avec `here().position()` pour retomber en bas de la page.
- Le titre exporté est celui du document au moment de l'export
  (`useDocStore`). Limite : dans l'export d'un document avec ses
  sous-documents, une page de garde d'un sous-document affiche le titre du
  document exporté.

## 3. Fichiers

| Fichier | Rôle |
|---|---|
| `src/frontend/apps/impress/src/features/dssn/page-garde/config.ts` | types, zones, tailles et positions du modèle (en points), couleurs, drapeau |
| `…/page-garde/blocs.tsx` | blocs `gardeTexte` (zone de texte), `gardeEmbleme` (drapeau ou logo), contenu en ligne `titreDocument`, navigation au clavier |
| `…/page-garde/styles.ts` | rendu dans l'éditeur (mêmes proportions que le PDF) |
| `…/page-garde/menu.tsx` | entrées du menu « / » et blocs du modèle |
| `…/page-garde/export.ts` | correspondances PDF, Word et ODT |
| `…/page-garde/i18n.ts` | traductions françaises |
| `…/page-garde/__tests__/export.test.ts` | 9 tests vitest (modèle, Typst) |
| `src/frontend/servers/y-provider/src/blockSpecs/PageDeGarde.ts` | copie du schéma pour le serveur de collaboration (mêmes types et propriétés) |

Fichiers d'origine touchés : voir `dssn/MODIFS.md`.

## 4. Vérifications faites (20/12/2026)

- insertion en tête et au milieu d'un document ; saisie dans chaque zone ;
  flèches entre zones vides ; Entrée dans le cadre ; rechargement (Yjs) ;
- renommage du document → titre de la page de garde mis à jour ;
- changement de logo (téléversement + analyse `media-check`) ;
- lecture seule (lien public en lecture, sans connexion) ;
- exports PDF, Word, ODT téléchargés depuis Docs ;
- `tsc`, ESLint, vitest (9 tests page de garde + 351 tests éditeur/exports de
  Docs), y-provider : `tsc`, ESLint, 41 tests.

## 5. Suites possibles

- « Nouveau document officiel » dans le bouton « Nouveau » ;
- autres modèles : note de service, procès-verbal, rapport avec sommaire ;
- police Marianne : licence réservée aux services de l'État français, Docs
  reste en Inter.
