/**
 * Couleurs du design système sénégalais (DSSN) dans les échelles de Docs.
 * Les verts commentés, les couleurs d'état et la plupart des gris viennent du
 * DSSN ; les autres nuances sont calculées entre elles.
 *
 * Contrastes vérifiés (voir __tests__). L'or (#FDEF42) ne sert ni au texte ni
 * aux boutons : il est illisible sur fond blanc.
 *
 * Après une modification : régénérer les jetons (voir dssn/THEME.md).
 */
const VERT = {
  'brand-050': '#f5fbf7',
  'brand-100': '#e4f4ea',
  'brand-150': '#d0ebda',
  'brand-200': '#b2dfc2',
  'brand-250': '#93d2aa',
  'brand-300': '#72c592',
  'brand-350': '#4cb87a', // vert clair
  'brand-400': '#3ba868',
  'brand-450': '#299857',
  'brand-500': '#118945',
  'brand-550': '#00853f', // vert Sénégal
  'brand-600': '#007035',
  'brand-650': '#005c2b', // vert au survol
  'brand-700': '#005025',
  'brand-750': '#00451f', // vert enfoncé
  'brand-800': '#04381a',
  'brand-850': '#062b15',
  'brand-900': '#071f10',
  'brand-950': '#06140b',
};

const GRIS = {
  'gray-025': '#f9f9f9', // le vert doit s'y lire : plus clair que le #F6F6F6 du DSSN
  'gray-050': '#eeeeee',
  'gray-100': '#e5e5e5',
  'gray-150': '#dddddd',
  'gray-200': '#cacaca',
  'gray-250': '#b7b7b7',
  'gray-300': '#a4a4a4',
  'gray-350': '#929292',
  'gray-400': '#868686',
  'gray-450': '#7b7b7b',
  'gray-500': '#707070',
  'gray-550': '#666666',
  'gray-600': '#575757',
  'gray-650': '#484848',
  'gray-700': '#3a3a3a',
  'gray-750': '#2d2d2d',
  'gray-800': '#212121',
  'gray-850': '#161616',
  'gray-900': '#101010',
  'gray-950': '#0a0a0a',
};

/** Couleurs principales des messages. */
const ETATS = {
  'success-550': '#18753c',
  'info-550': '#0063cb',
  'warning-550': '#b34000',
  'error-550': '#ce0500',
};

export const couleursDSSN = {
  ...VERT,
  ...GRIS,
  ...ETATS,
  'logo-1-light': '#00853f',
  'logo-2-light': '#e31b23',
  'logo-1-dark': '#4cb87a',
  'logo-2-dark': '#fdef42',
};

/**
 * Texte posé sur la couleur principale. Docs y met `brand-050`, un peu trop
 * peu contrasté sur le vert Sénégal.
 */
export const contextuelsDSSN = {
  content: {
    semantic: { brand: { 'on-brand': 'ref(globals.colors.gray-000)' } },
  },
};
