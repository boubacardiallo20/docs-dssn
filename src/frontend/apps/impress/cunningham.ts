import {
  dsfrGlobals,
  getUIKitThemesFromGlobals,
  whiteLabelGlobals,
} from '@gouvfr-lasuite/ui-components';

// DSSN
import {
  contextuelsDSSN,
  couleursDSSN,
} from './src/features/dssn/theme/couleurs';

const themeWhiteLabelLight = getUIKitThemesFromGlobals(whiteLabelGlobals, {
  prefix: 'default',
  variants: ['light'],
  overrides: {
    globals: {
      spacing: {
        '0': '0rem',
        none: '0rem',
        auto: 'auto',
        bx: '2.2rem',
        full: '100%',
        '3xs': '0.25rem',
        '2xs': '0.375rem',
      },
      font: {
        families: {
          base: 'Inter Variable, Roboto Flex Variable, sans-serif',
          accent: 'Inter Variable, Roboto Flex Variable, sans-serif',
        },
      },
    },
  },
});

const themeDefault = {
  default: themeWhiteLabelLight['default-light'],
};

const themesDSFRLight = getUIKitThemesFromGlobals(dsfrGlobals, {
  prefix: 'dsfr',
  variants: ['light'],
  overrides: {
    globals: {
      font: {
        families: {
          base: 'Marianne, Inter Variable, Roboto Flex Variable, sans-serif',
          accent: 'Marianne, Inter Variable, Roboto Flex Variable, sans-serif',
        },
      },
    },
  },
});

const themesDSFR = {
  dsfr: themesDSFRLight['dsfr-light'],
};

// DSSN : le thème par défaut de Docs, avec les couleurs du Sénégal
const themesDSSN = {
  dssn: getUIKitThemesFromGlobals(whiteLabelGlobals, {
    prefix: 'dssn',
    variants: ['light'],
    overrides: {
      globals: {
        font: {
          families: {
            base: 'Inter Variable, Roboto Flex Variable, sans-serif',
            accent: 'Inter Variable, Roboto Flex Variable, sans-serif',
          },
        },
        colors: couleursDSSN,
      },
      contextuals: contextuelsDSSN,
    },
  })['dssn-light'],
};

const docsTokens = {
  themes: {
    ...themeDefault,
    ...themesDSFR,
    ...themesDSSN, // DSSN
  },
};

export default docsTokens;
