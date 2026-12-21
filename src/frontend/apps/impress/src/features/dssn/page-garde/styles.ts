import { createGlobalStyle } from 'styled-components';

import {
  CADRE,
  COULEURS,
  EMBLEME,
  FILET,
  IMAGE_DATE,
  LARGEUR_UTILE,
  PAGE,
  ZONES,
  ZONE_STYLE,
} from './config';

/** Points de la page A4 → pixels de l'éditeur (1 pt = 4/3 px). */
const px = (points: number) => `${Math.round(points * (4 / 3) * 10) / 10}px`;

const TRICOLORE = `linear-gradient(90deg, ${COULEURS.vert} 0 33.33%, ${COULEURS.or} 33.33% 66.66%, ${COULEURS.rouge} 66.66%)`;

const styleZones = ZONES.map((zone) => {
  const s = ZONE_STYLE[zone];
  return `
  .bn-block-content[data-content-type="gardeTexte"]:has(> .dssn-garde-zone[data-zone="${zone}"]) {
    margin-top: ${px(Math.min(s.avant, 60))};
  }
  .dssn-garde-zone[data-zone="${zone}"] {
    font-size: ${px(s.taille)};
    font-weight: ${s.gras ? 700 : 400};
    font-style: ${s.italique ? 'italic' : 'normal'};
    ${s.majuscules ? 'text-transform: uppercase;' : ''}
    ${s.couleur ? `color: ${s.couleur};` : ''}
  }`;
}).join('\n');

/**
 * Les zones sont des blocs du document : leur texte se modifie comme ailleurs.
 * Seule la mise en forme (centrage, taille, capitales, cadre) est imposée.
 */
export const CSS_PAGE_DE_GARDE = `
  .bn-block-content[data-content-type="gardeTexte"],
  .bn-block-content[data-content-type="gardeEmbleme"] { width: 100%; }

  .dssn-garde-zone {
    width: 100%; text-align: center; line-height: 1.35;
    font-family: Marianne, var(--c--globals--font--families--base), Arial, sans-serif;
  }
  .dssn-garde-zone .bn-inline-content { min-width: 2em; }
  ${styleZones}

  /* Indication dans une zone vide (si le document est modifiable) */
  .bn-editor[contenteditable="true"] .dssn-garde-zone
    .bn-inline-content :has(> .ProseMirror-trailingBreak:only-child)::before,
  .bn-editor[contenteditable="true"] .dssn-garde-zone
    .bn-inline-content:has(> .ProseMirror-trailingBreak:only-child)::before {
    content: var(--dssn-indication); color: #a6a6a6; font-style: italic;
    font-weight: 400; text-transform: none; pointer-events: none;
  }
  .dssn-garde-zone--vide { display: none; }
  .bn-editor[contenteditable="true"] .dssn-garde-zone--vide { display: block; }

  /* À l'impression : ni bouton, ni poignée, ni zone vide */
  @media print {
    .dssn-garde-zone--vide,
    .bn-editor[contenteditable="true"] .dssn-garde-zone--vide,
    .dssn-garde-image__actions, .dssn-garde-embleme__actions,
    .dssn-garde-redimension .bn-resize-handle { display: none !important; }
    .dssn-garde-zone .bn-inline-content::before,
    .dssn-garde-zone .bn-inline-content ::before { content: none !important; }
  }

  /* Titre encadré : filet tricolore au-dessus, double cadre */
  .dssn-garde-filet {
    position: relative; margin: 0 auto; max-width: 100%;
    width: ${(FILET.largeur / LARGEUR_UTILE) * 100}%; height: ${px(FILET.epaisseur)}; background: ${TRICOLORE};
  }
  /* Zone de survol plus haute que le trait */
  .dssn-garde-filet.dssn-garde-redimension::before { content: ""; position: absolute; inset: -10px -4px; }
  .dssn-garde-filet.dssn-garde-redimension .bn-resize-handle { height: 16px; width: 7px; }
  .dssn-garde-zone[data-zone="cadre"] .dssn-garde-filet { margin-bottom: ${px(CADRE.filetApres)}; }
  .dssn-garde-cadre {
    position: relative;
    width: ${(CADRE.largeur / LARGEUR_UTILE) * 100}%; max-width: 100%;
    margin: 0 auto; box-sizing: border-box; padding: ${px(18)} ${px(14)};
    border: 1.5px solid currentColor; outline: 1.5px solid currentColor; outline-offset: 3px;
    line-height: 1.5;
  }

  /* La date, en bas à droite comme sur l'original */
  .bn-block-content[data-content-type="gardeTexte"]:has(> .dssn-garde-zone[data-zone="date"]) {
    margin-top: ${px(ZONE_STYLE.date.avant * 0.6)};
  }
  .dssn-garde-zone[data-zone="date"] {
    text-align: left;
    padding-left: ${((389 - PAGE.marge) / LARGEUR_UTILE) * 100}%;
  }
  .dssn-garde-zone[data-zone="date"] .bn-inline-content { text-decoration: underline; }

  /* Image facultative à gauche de la date, alignée sur le bas de la date */
  .dssn-garde-zone[data-zone="date"] { position: relative; }
  .dssn-garde-image { position: absolute; left: 0; bottom: 0; display: flex; }
  .bn-block-content[data-content-type="gardeTexte"]:has(> .dssn-garde-zone--image) {
    margin-top: ${px(30)};
  }
  .dssn-garde-zone--image[data-zone="date"] {
    padding-left: 0; display: flex; align-items: flex-end;
  }
  .dssn-garde-zone--image .dssn-garde-image {
    position: relative; flex: 0 0 ${((389 - PAGE.marge) / LARGEUR_UTILE) * 100}%;
  }
  .dssn-garde-image__cadre { position: relative; max-width: 95%; }
  .dssn-garde-image img {
    display: block; width: auto; height: auto;
    max-width: min(${px(IMAGE_DATE.largeur)}, 100%); max-height: ${px(IMAGE_DATE.hauteur)};
  }
  .dssn-garde-image__cadre--choisie img { width: 100%; max-width: none; max-height: none; }
  .dssn-garde-image__actions { display: flex; gap: 4px; white-space: nowrap; }
  .dssn-garde-zone--image .dssn-garde-image__actions {
    position: absolute; z-index: 2; left: 0; top: 100%; padding-top: 4px; display: none;
  }
  .dssn-garde-image__cadre:hover .dssn-garde-image__actions,
  .dssn-garde-image__cadre:focus-within .dssn-garde-image__actions { display: flex; }
  .dssn-garde-tire .dssn-garde-image__actions { display: none !important; }
  .dssn-garde-image__actions button {
    font: 500 12px var(--c--globals--font--families--base), sans-serif;
    padding: 4px 8px; border-radius: 4px; cursor: pointer;
    border: 1px solid var(--c--globals--colors--gray-200, #ddd); background: #fff; color: #333;
  }
  .dssn-garde-image__actions button:hover { background: #f2f1ee; }
  .dssn-garde-zone:not(.dssn-garde-zone--image) .dssn-garde-image__actions button {
    border-style: dashed; color: #757575;
  }

  /* Poignées des images de Docs (BlockNote les réserve aux blocs de fichier) */
  .dssn-garde-redimension .bn-resize-handle {
    display: none; position: absolute; z-index: 1; top: 50%; transform: translateY(-50%);
    box-sizing: border-box; width: 8px; height: 30px; cursor: ew-resize; touch-action: none;
    background: #000; border: 1px solid #fff; border-radius: 4px;
  }
  .dssn-garde-redimension:hover .bn-resize-handle,
  .dssn-garde-tire .bn-resize-handle { display: block; }

  /* Drapeau ou logo, puis filet tricolore */
  .dssn-garde-embleme {
    width: 100%; display: flex; flex-direction: column; align-items: center;
    margin-top: ${px(EMBLEME.avant)};
  }
  .dssn-garde-embleme__image { position: relative; width: ${px(EMBLEME.largeur)}; height: ${px(EMBLEME.hauteur)}; }
  .dssn-garde-embleme__image--choisie { height: auto; max-width: 100%; }
  .dssn-garde-embleme__image--choisie img,
  .dssn-garde-embleme__image--choisie svg { height: auto !important; }
  .dssn-garde-embleme__image img,
  .dssn-garde-embleme__image svg { width: 100%; height: 100%; object-fit: contain; display: block; }
  .dssn-garde-embleme .dssn-garde-filet { margin-top: ${px(EMBLEME.filetAvant)}; }
  .dssn-garde-embleme__actions {
    position: absolute; top: 50%; left: 100%; padding-left: 8px; transform: translateY(-50%);
    display: none; gap: 4px; white-space: nowrap;
  }
  .dssn-garde-embleme__image:hover .dssn-garde-embleme__actions,
  .dssn-garde-embleme__image:focus-within .dssn-garde-embleme__actions { display: flex; }
  .dssn-garde-tire .dssn-garde-embleme__actions { display: none !important; }
  .dssn-garde-embleme__actions button {
    font: 500 12px var(--c--globals--font--families--base), sans-serif;
    padding: 4px 8px; border-radius: 4px; cursor: pointer;
    border: 1px solid var(--c--globals--colors--gray-200, #ddd); background: #fff; color: #333;
  }
  .dssn-garde-embleme__actions button:hover { background: #f2f1ee; }

  /* Titre du document appelé dans le texte */
  /* Indice en édition seulement : ce texte suit le titre du document. */
  .ProseMirror[contenteditable='true'] .dssn-titre-document {
    border-bottom: 1px dotted rgba(0, 133, 63, .55);
  }
  /* Document encore sans titre : une indication, comme dans les zones vides */
  .ProseMirror[contenteditable='true'] .dssn-titre-document--vide {
    color: #a6a6a6; font-style: italic; font-weight: 400; text-transform: none;
  }
`;

/** Les mêmes styles dans l'éditeur (la copie figée les emporte, voir blocs.tsx). */
export const StylePageDeGarde = createGlobalStyle`${CSS_PAGE_DE_GARDE}`;
