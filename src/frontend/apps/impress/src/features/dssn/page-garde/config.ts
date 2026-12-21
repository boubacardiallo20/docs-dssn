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

import { isSafeUrl } from '@/utils/url';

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
  /** Zone « date » : image facultative à gauche de la date ; vide = aucune. */
  image: { default: '' as string },
  /** Largeur choisie pour l'image, en points ; 0 = taille automatique. */
  largeurImage: { default: 0 as number },
  /** Zone « cadre » : largeur du cadre, en points ; 0 = automatique. */
  largeurCadre: { default: 0 as number },
  /** Zone « cadre » : largeur du filet tricolore, en points ; 0 = automatique. */
  largeurFilet: { default: 0 as number },
};

export const proprietesEmbleme = {
  /** Adresse d'un logo téléversé ; vide = drapeau du Sénégal. */
  logo: { default: '' as string },
  /** Largeur choisie (drapeau ou logo), en points ; 0 = automatique. */
  largeurLogo: { default: 0 as number },
  /** Largeur du filet tricolore, en points ; 0 = automatique. */
  largeurFilet: { default: 0 as number },
};

/**
 * Mise en forme de chaque zone, en points sur une page A4 (595 × 842 pt),
 * mesurée sur l'original. `avant` : espace au-dessus de la zone.
 * L'éditeur affiche 1 pt = 4/3 px ; l'export PDF les reprend tels quels.
 */
export const PAGE = { largeur: 595, hauteur: 842, marge: 48 };
/** Largeur entre les marges : 100 % de la largeur du texte dans l'éditeur. */
export const LARGEUR_UTILE = PAGE.largeur - 2 * PAGE.marge;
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
  largeurMin: 36,
  largeurMax: 300,
  hauteurMax: 90,
  filetAvant: 30,
};
/** Filet tricolore : seule sa largeur se règle, jusqu'à celle du cadre. */
export const FILET = {
  largeur: 64,
  epaisseur: 3,
  hauteur: Infinity,
  largeurMin: 24,
  largeurMax: 484,
  hauteurMax: Infinity,
};
/** Cadre du titre : sa largeur se règle, sa hauteur suit le texte. */
export const CADRE = {
  largeur: 484,
  filetApres: 24,
  hauteur: Infinity,
  largeurMin: 160,
  largeurMax: 484,
  hauteurMax: Infinity,
};
/** La date commence à 389 pt du bord gauche de la page (341 pt de la marge). */
export const DATE_GAUCHE = 389 - PAGE.marge;
/**
 * Image à gauche de la date, en points : boîte de la taille automatique, et
 * limites quand on la redimensionne (elle reste avant la date, et la page de
 * garde sur une page). `blanc` : hauteur libre au-dessus du bas de la date.
 */
export const IMAGE_DATE = {
  largeur: 240,
  hauteur: 150,
  largeurMin: 36,
  largeurMax: 325,
  hauteurMax: 200,
  blanc: 180,
};

interface LimitesImage {
  largeur: number;
  hauteur: number;
  largeurMin: number;
  largeurMax: number;
  hauteurMax: number;
}

/**
 * Taille d'une image en points, proportions gardées (éditeur et exports) :
 * `choisie` est la largeur donnée par les poignées, 0 = taille automatique.
 */
export const tailleImage = (
  limites: LimitesImage,
  largeur: number,
  hauteur: number,
  choisie = 0,
) => {
  // Un SVG sans dimensions, une image illisible : la boîte automatique.
  if (!(largeur > 0) || !(hauteur > 0)) {
    return { largeur: limites.largeur, hauteur: limites.hauteur };
  }
  const echelle =
    choisie > 0
      ? Math.min(
          Math.max(choisie, limites.largeurMin) / largeur,
          limites.largeurMax / largeur,
          limites.hauteurMax / hauteur,
        )
      : Math.min(limites.largeur / largeur, limites.hauteur / hauteur);
  return { largeur: largeur * echelle, hauteur: hauteur * echelle };
};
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

// --- Valeurs lues dans le document --------------------------------------------

/*
 * Un document partagé peut contenir des valeurs que cet éditeur n'a pas écrites
 * (ancienne version, import, API, collage). Elles sont vérifiées ici, une fois
 * pour l'affichage et les exports : une valeur invalide redevient automatique.
 */

/** Largeur choisie, dans ses limites ; 0 (automatique) si elle est invalide. */
export const largeurValide = (
  { largeurMin, largeurMax }: { largeurMin: number; largeurMax: number },
  valeur: unknown,
) =>
  typeof valeur === 'number' && Number.isFinite(valeur) && valeur > 0
    ? Math.min(Math.max(valeur, largeurMin), largeurMax)
    : 0;

/** Adresse d'image acceptée par Docs (http, https), sinon aucune. */
export const imageValide = (url: unknown) =>
  typeof url === 'string' && url && isSafeUrl(url) ? url : '';

type Brut<T> = { [cle in keyof T]?: unknown };

export const zoneValidee = (props: Brut<typeof proprietesZone>) => ({
  // Zone inconnue : la mise en forme la plus neutre, le texte est gardé.
  zone: ZONES.includes(props.zone as Zone)
    ? (props.zone as Zone)
    : ('direction' as const),
  image: props.zone === 'date' ? imageValide(props.image) : '',
  largeurImage: largeurValide(IMAGE_DATE, props.largeurImage),
  largeurCadre: largeurValide(CADRE, props.largeurCadre),
  largeurFilet: largeurValide(FILET, props.largeurFilet),
});

export const emblemeValide = (props: Brut<typeof proprietesEmbleme>) => ({
  logo: imageValide(props.logo),
  largeurLogo: largeurValide(EMBLEME, props.largeurLogo),
  largeurFilet: largeurValide(FILET, props.largeurFilet),
});
