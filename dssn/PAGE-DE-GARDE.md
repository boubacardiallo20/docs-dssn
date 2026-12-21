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
- **Image à gauche de la date** (facultative : illustration, cachet, logo d'un
  partenaire…) : bouton « Ajouter une image », puis au survol « Changer
  l'image » ou « Retirer l'image ». Proportions gardées, bas aligné sur la date. Le bouton n'apparaît ni en lecture seule ni
  dans les exports.
- **Redimensionner** : le drapeau, le logo, l'image de la date et les deux
  filets tricolores et le cadre du titre (largeur seulement ; la hauteur du
  cadre suit le texte) ont les mêmes
  poignées que les images de Docs (au survol, à gauche et à droite). Largeur
  enregistrée en points (`largeurLogo`, `largeurImage`, `largeurFilet`,
  `largeurCadre`, 0 = automatique) et
  reprise par les trois exports ; Ctrl+Z annule. Limites (`config.ts`) : drapeau
  et logo 300 × 90 pt, image 325 × 200 pt, filets et cadre 484 pt, pour que la page de garde tienne sur
  une page et que l'image reste avant la date. « Drapeau » et « Retirer
  l'image » remettent la taille automatique.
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

![Image à gauche de la date : PDF, Word, ODT](images/garde-5-image-date.png)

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
| `…/page-garde/blocs.tsx` | blocs `gardeTexte` (zone de texte), `gardeEmbleme` (drapeau ou logo), contenu en ligne `titreDocument` |
| `…/page-garde/clavier.ts` | protection des zones : touches, raccourcis Markdown, collage |
| `…/page-garde/styles.ts` | rendu dans l'éditeur (mêmes proportions que le PDF) |
| `…/page-garde/menu.tsx` | entrées du menu « / » et blocs du modèle |
| `…/page-garde/export.ts` | correspondances PDF, Word et ODT |
| `…/page-garde/i18n.ts` | traductions (français, allemand, néerlandais, espagnol) |
| `…/page-garde/__tests__/export.test.ts` | 15 tests vitest (modèle, Typst) |
| `…/page-garde/__tests__/robustesse.test.ts` | 53 tests vitest (valeurs invalides, clavier, collage, Markdown) |
| `src/frontend/servers/y-provider/src/blockSpecs/PageDeGarde.ts` | copie du schéma pour le serveur de collaboration (mêmes types et propriétés) |

Fichiers d'origine touchés : voir `dssn/MODIFS.md`.

## 4. Vérifications faites (20/12/2026)

- insertion en tête et au milieu d'un document ; saisie dans chaque zone ;
  flèches entre zones vides ; Entrée dans le cadre ; rechargement (Yjs) ;
- renommage du document → titre de la page de garde mis à jour ;
- changement de logo (téléversement + analyse `media-check`) ;
- lecture seule (lien public en lecture, sans connexion) ;
- exports PDF, Word, ODT téléchargés depuis Docs ;
- `tsc`, ESLint, vitest (15 tests page de garde + 351 tests éditeur/exports de
  Docs), y-provider : `tsc`, ESLint, 41 tests.

Ajout du 21/12/2026, image à gauche de la date : ajout, rechargement, saisie de
la date, retrait, exports PDF, Word et ODT. Redimensionnement du drapeau, du
logo et de l'image : limites, annulation, rechargement, exports, page unique aux
tailles maximales.

## 5. Robustesse (21/12/2026)

Comportement garanti, vérifié par les tests et dans le navigateur :

| Situation | Résultat |
|---|---|
| Retour arrière au début d'une zone, Suppr à la fin, zone vide comprise | rien n'est supprimé ni fusionné ; pour retirer une zone, sélection puis Suppr, ou menu du bloc |
| Zone restée seule (tout le reste supprimé) | Retour arrière la change en paragraphe |
| `#`, `-`, `1.`, `>`, `«`, `[ ]`, `---`, ` ``` ` en début de zone, Tab, Ctrl+Alt+1… | le texte est écrit tel quel, la zone garde sa forme |
| Collage de plusieurs lignes, d'un titre ou d'une liste | des lignes dans la même zone, gras et liens gardés |
| Copie de la page entière | recollée à l'identique |
| Seconde page de garde demandée depuis une zone ou un bloc imbriqué | insérée après la première, au premier niveau |
| Largeur invalide (texte, NaN, négative, énorme), zone inconnue | valeur automatique ou limite du modèle, mise en forme neutre ; le texte est gardé |
| Adresse d'image refusée par `isSafeUrl` (`javascript:`, `data:`…) | ignorée à l'écran et dans tous les exports |
| Zone vide | indication grise à l'écran (« Nom du ministère »…), jamais imprimée ni exportée |
| Logo introuvable | drapeau, à l'écran et dans les exports |
| Fichier qui n'est pas une image, envoi en échec, analyse refusée | message d'erreur, l'image précédente reste |
| Bloc supprimé par un autre auteur pendant l'envoi | envoi abandonné sans erreur |

Alignement sur Docs : contrôle `isSafeUrl`, messages `useToastProvider`, images
décoratives en `pdf.artifact` et texte de remplacement du logo (PDF/UA),
commentaires gardés sur le titre. L'export HTML emporte la mise en forme de la
page de garde, sans bouton ni poignée.

Limites connues :

- l'export Markdown garde le texte et l'adresse des images, sans les joindre à
  l'archive (Docs ne joint que les fichiers de ses propres blocs) ; ni drapeau
  ni cadre, que Markdown ne sait pas décrire ;
- Word et ODT vérifiés avec LibreOffice, pas avec Microsoft Word ;
- les protections de frappe sont vérifiées au clavier physique, pas avec le
  clavier d'un téléphone.

## 6. Sommaire automatique (21/12/2026)

Bloc « Sommaire » (`/sommaire`, groupe « Modèles officiels »), ajouté aussi
après la page de garde. Il liste les titres de niveau 1 à 3, se met à jour
pendant la frappe et un clic mène au titre. Il n'enregistre rien dans le
document : il est recalculé à l'affichage.

| Format | Résultat |
|---|---|
| PDF | table des matières de Typst, numéros de page exacts, lignes cliquables |
| Word | champ « Table des matières » déjà rempli ; Word propose à l'ouverture de mettre à jour les champs, ce qui écrit les numéros de page |
| ODT | lignes cliquables, numéros de page calculés à l'ouverture |
| HTML, Markdown | liste des titres (liens en HTML), sans numéro de page |

![Sommaire dans l'éditeur, puis en PDF, Word et ODT](images/garde-6-sommaire.png)

Sans aucun titre, le sommaire et le saut de page qui le suit sont omis des
exports PDF, Word et ODT : pas de page blanche. Le saut est gardé si le sommaire
suivait la page de garde ou un texte sur la même page. Dans l'éditeur, une
indication rappelle son rôle.

- Le nom des personnes mentionnées et le libellé des renvois font partie du
  titre ; un renvoi sans libellé n'est repris qu'en PDF.
- Un titre vide est exporté en paragraphe vide si le document a un sommaire :
  pas de ligne blanche, et le PDF reste déclaré accessible (PDF/UA).

Fichiers : `src/frontend/apps/impress/src/features/dssn/sommaire/` (`titres.ts`,
`bloc.tsx`, `menu.tsx`, `export.ts`, 12 tests), schéma serveur dans
`PageDeGarde.ts` de y-provider.

## 7. Numérotation des pages (21/12/2026)

Case « Numéroter les pages » dans la fenêtre d'export (PDF, Word, ODT), cochée
d'avance si le document commence par une page de garde. Résultat : « 2 / 12 »
centré en bas de page.

- La page de garde n'est ni numérotée ni comptée : la page suivante porte le
  numéro 1, et le sommaire donne les mêmes numéros.
- La page de garde doit être en tête du document et suivie d'un saut de page ;
  sinon, toutes les pages sont numérotées à partir de 1.
- Case décochée : l'export est celui de Docs, sans pied de page.
- Le choix est fixé au clic sur « Télécharger » : fermer la fenêtre pendant
  l'export n'y change rien.
- Une page de garde entièrement vide ne compte pas.
- ODT illisible ou de forme inattendue : le fichier reste intact, sans numéros ;
  si seule la page de garde n'est pas repérable, toutes les pages sont numérotées.

| Format | Moyen |
|---|---|
| PDF | pied de page et compteur de Typst |
| Word | page de garde dans sa propre section, sans pied ; champs PAGE et SECTIONPAGES (NUMPAGES sans page de garde) |
| ODT | modèle de page « Couverture » sans pied, puis « Standard » numéroté |

Limite : LibreOffice 7.3 n'affiche pas SECTIONPAGES ; un fichier **Word** avec
page de garde ouvert dans LibreOffice montre « 2 / » sans le total. L'export ODT
n'a pas ce défaut. Non vérifié avec Microsoft Word.

Vérifié sur de vrais exports : 65 à 97 pages, colonnes, arabe, emoji, code Typst
dans un titre, bloc imbriqué sous la page de garde. Deux défauts viennent de
Docs, avec ou sans ces ajouts : l'arabe en carrés dans le PDF (police absente) et
la perte de PDF/UA quand un niveau de titre est sauté (titre 1 puis titre 3).

Fichiers : `src/frontend/apps/impress/src/features/dssn/numerotation/`
(`preparer.ts`, `export.ts`, `CaseNumerotation.tsx`, 14 tests).

![Fenêtre d'export et pages numérotées](images/garde-7-numerotation.png)

## 8. Suites possibles

- « Nouveau document officiel » dans le bouton « Nouveau » ;
- autres modèles : note de service, procès-verbal, rapport avec sommaire ;
- police Marianne : licence réservée aux services de l'État français, Docs
  reste en Inter.
