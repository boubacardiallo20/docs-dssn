import { DefaultReactSuggestionItem } from '@blocknote/react';
import i18next, { t } from 'i18next';

import { TYPE_SOMMAIRE } from '../sommaire/titres';

import { TYPE_EMBLEME, TYPE_TITRE_DOCUMENT, TYPE_ZONE, Zone } from './config';
import { ajouterTraductionsPageDeGarde } from './i18n';

type Contenu = string | { type: string; props: Record<string, never> }[];
type NouveauBloc = {
  type: string;
  props?: Record<string, string>;
  content?: Contenu;
};

interface BlocEditeur {
  id: string;
  type: string;
  content?: unknown;
  children?: unknown[];
}

/** Ce dont le menu a besoin de l'éditeur. */
interface EditeurMenu {
  getTextCursorPosition: () => {
    block: BlocEditeur;
  };
  getParentBlock: (bloc: string) => BlocEditeur | undefined;
  getNextBlock: (bloc: string) => BlocEditeur | undefined;
  insertBlocks: (
    blocs: NouveauBloc[],
    repere: string,
    placement: 'before' | 'after',
  ) => { id: string }[];
  replaceBlocks: (
    anciens: string[],
    blocs: NouveauBloc[],
  ) => { insertedBlocks: { id: string }[] };
  setTextCursorPosition: (bloc: string, placement: 'start' | 'end') => void;
  document: { id: string }[];
}

const IconePage = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="currentColor"
      d="M6 2h9l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm8 1.5V8h4.5L14 3.5ZM8 6v2h4V6H8Zm-1 6v4h10v-4H7Zm1 1h8v2H8v-2Zm2 5v1h4v-1h-4Z"
    />
  </svg>
);

/** « Décembre 2026 » : la date habituelle des pages de garde. */
export const moisEnCours = (date = new Date()) => {
  const texte = date.toLocaleDateString('fr-FR', {
    month: 'long',
    year: 'numeric',
  });
  return texte.charAt(0).toUpperCase() + texte.slice(1);
};

const zone = (nom: Zone, content?: Contenu): NouveauBloc => ({
  type: TYPE_ZONE,
  props: { zone: nom },
  content,
});

/** Les blocs d'une page de garde du modèle « ministère ». */
export const blocsPageDeGardeMinistere = (): NouveauBloc[] => [
  zone('republique', 'République du Sénégal'),
  zone('devise', 'Un Peuple – Un But – Une Foi'),
  { type: TYPE_EMBLEME },
  zone('ministere'),
  zone('direction'),
  zone('cadre', [{ type: TYPE_TITRE_DOCUMENT, props: {} }]),
  zone('date', moisEnCours()),
  { type: 'pageBreak' },
  { type: TYPE_SOMMAIRE },
  { type: 'pageBreak' },
  // Le texte du document reprend après le saut de page.
  { type: 'paragraph' },
];

const DE_LA_GARDE = [TYPE_ZONE, TYPE_EMBLEME];

const estVide = (bloc: BlocEditeur) =>
  bloc.type === 'paragraph' &&
  !bloc.children?.length &&
  Array.isArray(bloc.content) &&
  bloc.content.length === 0;

/**
 * Où insérer la page de garde : au premier niveau du document (un saut de page
 * ne va ni dans une colonne ni sous un autre bloc), et après la page de garde
 * entière si le curseur est dans l'une de ses zones.
 */
const repere = (editeur: EditeurMenu) => {
  const depart = editeur.getTextCursorPosition().block;
  let courant = depart;
  for (
    let parent = editeur.getParentBlock(courant.id);
    parent;
    parent = editeur.getParentBlock(courant.id)
  ) {
    courant = parent;
  }
  if (DE_LA_GARDE.includes(courant.type)) {
    for (
      let suivant = editeur.getNextBlock(courant.id);
      suivant && DE_LA_GARDE.includes(suivant.type);
      suivant = editeur.getNextBlock(courant.id)
    ) {
      courant = suivant;
    }
  }
  return { courant, vide: courant === depart && estVide(courant) };
};

/**
 * Entrée du groupe « Modèles officiels » du menu « / » : la page de garde
 * (suivie d'un saut de page ; elle remplace la ligne si celle-ci est vide), le
 * curseur placé sur le nom du ministère. Le titre du document y est déjà dans
 * le cadre.
 */
export const getPageDeGardeSlashMenuItems = (
  editor: unknown,
): DefaultReactSuggestionItem[] => {
  ajouterTraductionsPageDeGarde(i18next);
  const editeur = editor as EditeurMenu;
  const groupe = t('Official templates');
  return [
    {
      title: t('Cover page — ministry'),
      subtext: t('Official cover page: header, framed title, date'),
      aliases: [
        'garde',
        'page de garde',
        'couverture',
        'modele',
        'modèle',
        'officiel',
        'cover',
        'template',
      ],
      group: groupe,
      icon: <IconePage />,
      onItemClick: () => {
        const { courant, vide } = repere(editeur);
        // La page de garde commence une page : un saut de page la précède
        // si elle n'est pas en tête du document.
        const enTete = vide && editeur.document[0]?.id === courant.id;
        const blocs: NouveauBloc[] = [
          ...(enTete ? [] : [{ type: 'pageBreak' }]),
          ...blocsPageDeGardeMinistere(),
        ];
        const inseres = vide
          ? editeur.replaceBlocks([courant.id], blocs).insertedBlocks
          : editeur.insertBlocks(blocs, courant.id, 'after');
        // Le curseur sur le nom du ministère, la première zone à remplir.
        const ministere = inseres[enTete ? 3 : 4];
        if (ministere) {
          editeur.setTextCursorPosition(ministere.id, 'start');
        }
      },
    },
  ];
};
