import { createGlobalStyle } from 'styled-components';

import {
  CADRE,
  COULEURS,
  EMBLEME,
  FILET,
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
export const StylePageDeGarde = createGlobalStyle`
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
    .bn-inline-content:has(> .ProseMirror-trailingBreak:only-child)::before {
    content: var(--dssn-indication); color: #a6a6a6; font-style: italic;
    font-weight: 400; text-transform: none; pointer-events: none;
  }
  .bn-editor:not([contenteditable="true"]) .dssn-garde-zone--vide { display: none; }

  /* Titre encadré : filet tricolore au-dessus, double cadre */
  .dssn-garde-zone[data-zone="cadre"]::before {
    content: ""; display: block; margin: 0 auto ${px(CADRE.filetApres)};
    width: ${px(FILET.largeur)}; height: ${px(FILET.epaisseur)}; background: ${TRICOLORE};
  }
  .dssn-garde-cadre {
    width: ${(CADRE.largeur / (PAGE.largeur - 2 * PAGE.marge)) * 100}%; max-width: 100%;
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
    padding-left: ${((389 - PAGE.marge) / (PAGE.largeur - 2 * PAGE.marge)) * 100}%;
  }
  .dssn-garde-zone[data-zone="date"] .bn-inline-content { text-decoration: underline; }

  /* Drapeau ou logo, puis filet tricolore */
  .dssn-garde-embleme {
    width: 100%; display: flex; flex-direction: column; align-items: center;
    margin-top: ${px(EMBLEME.avant)};
  }
  .dssn-garde-embleme__image { position: relative; width: ${px(EMBLEME.largeur)}; height: ${px(EMBLEME.hauteur)}; }
  .dssn-garde-embleme__image img,
  .dssn-garde-embleme__image svg { width: 100%; height: 100%; object-fit: contain; display: block; }
  .dssn-garde-embleme__filet {
    margin-top: ${px(EMBLEME.filetAvant)}; width: ${px(FILET.largeur)};
    height: ${px(FILET.epaisseur)}; background: ${TRICOLORE};
  }
  .dssn-garde-embleme__actions {
    position: absolute; top: 50%; left: calc(100% + 8px); transform: translateY(-50%);
    display: none; gap: 4px; white-space: nowrap;
  }
  .dssn-garde-embleme__image:hover .dssn-garde-embleme__actions,
  .dssn-garde-embleme__image:focus-within .dssn-garde-embleme__actions { display: flex; }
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
`;
