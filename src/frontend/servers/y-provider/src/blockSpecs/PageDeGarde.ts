import { createBlockSpec, createInlineContentSpec } from '@blocknote/core';

// DSSN : page de garde officielle. Mêmes types et propriétés que dans
// l'éditeur (apps/impress/src/features/dssn/page-garde/config.ts), pour que
// les documents passent par le serveur sans perdre la page de garde.
const ZONES = [
  'republique',
  'devise',
  'ministere',
  'direction',
  'cadre',
  'date',
] as const;

export const GardeTexteBlock = createBlockSpec(
  {
    type: 'gardeTexte' as const,
    propSchema: {
      zone: { default: 'cadre', values: ZONES },
      image: { default: '' },
      largeurImage: { default: 0 },
      largeurCadre: { default: 0 },
      largeurFilet: { default: 0 },
    },
    content: 'inline' as const,
  },
  {
    render: (block) => {
      const dom = document.createElement('div');
      dom.setAttribute('data-zone', block.props.zone);
      const contentDOM = document.createElement('p');
      dom.appendChild(contentDOM);
      return { dom, contentDOM };
    },
    toExternalHTML: (block) => {
      const dom = document.createElement(
        block.props.zone === 'cadre' ? 'h1' : 'p',
      );
      return { dom, contentDOM: dom };
    },
  },
);

export const GardeEmblemeBlock = createBlockSpec(
  {
    type: 'gardeEmbleme' as const,
    propSchema: {
      logo: { default: '' },
      largeurLogo: { default: 0 },
      largeurFilet: { default: 0 },
    },
    content: 'none' as const,
  },
  {
    render: () => ({ dom: document.createElement('div') }),
    toExternalHTML: () => ({ dom: document.createElement('div') }),
  },
);

export const TitreDocumentInline = createInlineContentSpec(
  { type: 'titreDocument' as const, propSchema: {}, content: 'none' as const },
  {
    render: () => {
      const dom = document.createElement('span');
      dom.setAttribute('data-titre-document', '');
      return { dom };
    },
  },
);

// Le sommaire n'enregistre rien : l'éditeur le recalcule à l'affichage. Comme
// docChildren, il ne laisse rien dans les conversions du serveur.
export const SommaireBlock = createBlockSpec(
  { type: 'sommaire' as const, propSchema: {}, content: 'none' as const },
  {
    render: () => ({ dom: document.createElement('div') }),
    toExternalHTML: () => ({ dom: document.createElement('div') }),
  },
);
