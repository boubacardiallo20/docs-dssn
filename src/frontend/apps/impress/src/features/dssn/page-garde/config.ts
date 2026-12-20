/**
 * Page de garde officielle DSSN : configuration commune à l'éditeur et aux
 * exports. Modèle : page de garde du ministère des Finances et du Budget
 * (rapport trimestriel d'exécution du budget, juin 2026), avec les éléments du
 * système de design sénégalais (drapeau, filets tricolores, bande de pied).
 *
 * La page de garde est une suite de blocs ordinaires du document :
 * - « gardeTexte » : une zone de texte (pays, devise, ministère, direction,
 *   titre encadré, date), écrite comme tout texte de Docs (gras, liens,
 *   mentions, menu « / »…) ; seule sa mise en forme est imposée ;
 * - « gardeEmbleme » : le drapeau (ou un logo) et le filet tricolore ;
 * - « titreDocument » : élément en ligne qui affiche le titre du document.
 *
 * Le serveur de collaboration (servers/y-provider/src/blockSpecs/PageDeGarde.ts)
 * déclare les mêmes types et propriétés : les garder identiques.
 */

export const TYPE_ZONE = 'gardeTexte';
export const TYPE_EMBLEME = 'gardeEmbleme';
export const TYPE_TITRE_DOCUMENT = 'titreDocument';

export const ZONES = [
  'republique',
  'devise',
  'ministere',
  'direction',
  'cadre',
  'date',
] as const;
export type Zone = (typeof ZONES)[number];

export const proprietesZone = {
  zone: { default: 'cadre' as Zone, values: ZONES },
};

export const proprietesEmbleme = {
  /** Adresse d'un logo téléversé ; vide = drapeau du Sénégal. */
  logo: { default: '' as string },
};

/**
 * Mise en forme de chaque zone, en points sur une page A4 (595 × 842 pt),
 * mesurée sur l'original. `avant` : espace au-dessus de la zone.
 * L'éditeur affiche 1 pt = 4/3 px ; l'export PDF les reprend tels quels.
 */
export const PAGE = { largeur: 595, hauteur: 842, marge: 48 };
export const ZONE_STYLE: Record<
  Zone,
  {
    taille: number;
    avant: number;
    gras?: boolean;
    italique?: boolean;
    majuscules?: boolean;
    couleur?: string;
  }
> = {
  republique: { taille: 13, avant: 33, gras: true },
  devise: { taille: 8.5, avant: 8, italique: true, couleur: '#666666' },
  ministere: { taille: 12, avant: 9, gras: true, majuscules: true },
  direction: { taille: 10, avant: 3, couleur: '#3a3a3a' },
  cadre: { taille: 13.5, avant: 18, gras: true, majuscules: true },
  date: { taille: 12, avant: 200, gras: true, italique: true },
};
export const EMBLEME = {
  avant: 16,
  largeur: 81,
  hauteur: 54,
  filetAvant: 30,
};
export const FILET = { largeur: 64, epaisseur: 3 };
export const CADRE = { largeur: 484, filetApres: 24 };
/** La date commence à 389 pt du bord gauche de la page (341 pt de la marge). */
export const DATE_GAUCHE = 389 - PAGE.marge;
export const BANDE = { hauteur: 5 };

/** Couleurs du DSSN (dssn-senegal.css : --sen-green-sun, gold, red). */
export const COULEURS = {
  vert: '#00853F',
  or: '#FDEF42',
  rouge: '#E31B23',
};

/** Drapeau du Sénégal (artwork/senegal-flag.svg du DSSN). */
export const DRAPEAU_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 60"><rect width="30" height="60" fill="#00853F"/><rect x="30" width="30" height="60" fill="#FDEF42"/><rect x="60" width="30" height="60" fill="#E31B23"/><path fill="#00853F" d="m45 18 3.08 8.84h9.36l-7.58 5.46 2.91 8.9L45 35.72l-7.77 5.48 2.91-8.9-7.58-5.46h9.36z"/></svg>';

/** Sommets de l'étoile du drapeau, dans le repère 90 × 60 du SVG. */
export const ETOILE: [number, number][] = [
  [45, 18],
  [48.08, 26.84],
  [57.44, 26.84],
  [49.86, 32.3],
  [52.77, 41.2],
  [45, 35.72],
  [37.23, 41.2],
  [40.14, 32.3],
  [32.56, 26.84],
  [41.92, 26.84],
];
