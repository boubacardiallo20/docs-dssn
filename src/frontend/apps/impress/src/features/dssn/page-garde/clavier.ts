/**
 * Protection des zones de la page de garde au clavier et au collage.
 *
 * Une zone est un bloc de texte à place fixe : les touches et raccourcis de
 * l'éditeur qui fusionnent, imbriquent ou changent le type d'un bloc y sont
 * neutralisés (l'ordinaire de Docs reste valable partout ailleurs). Pour
 * retirer une zone ou toute la page : sélection puis Suppr, ou menu du bloc.
 */
import {
  type BlockNoteEditor,
  blockToNode,
  createExtension,
} from '@blocknote/core';
import { Fragment, type Node, Slice } from '@tiptap/pm/model';
import { type EditorState, Plugin } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';

import { TYPE_EMBLEME, TYPE_ZONE } from './config';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Editeur = BlockNoteEditor<any, any, any>;

/** La sélection tient-elle entièrement dans une zone ? */
const dansUneZone = ({ selection }: EditorState) =>
  selection.$from.parent.type.name === TYPE_ZONE &&
  selection.$from.sameParent(selection.$to);

const curseurAuBord = (state: EditorState, bord: 'debut' | 'fin') => {
  const { selection } = state;
  return (
    selection.empty &&
    dansUneZone(state) &&
    selection.$from.parentOffset ===
      (bord === 'debut' ? 0 : selection.$from.parent.content.size)
  );
};

// --- Flèches -----------------------------------------------------------------

/**
 * Flèches haut/bas entre les zones : le navigateur place sinon le curseur
 * « entre » deux blocs quand la zone voisine est vide, et la frappe crée un
 * paragraphe parasite. On va donc soi-même au début (ou à la fin) du bloc
 * texte voisin, en sautant le drapeau.
 */
const deplacer = (editor: Editeur, sens: 'up' | 'down') => {
  const state = editor.prosemirrorState;
  if (!state.selection.empty || !dansUneZone(state)) {
    return false;
  }
  const vue = editor.prosemirrorView;
  if (!vue || !vue.endOfTextblock(sens)) {
    return false; // encore une ligne dans la zone : comportement normal
  }
  const suivant = (bloc: Parameters<Editeur['getNextBlock']>[0]) =>
    sens === 'down' ? editor.getNextBlock(bloc) : editor.getPrevBlock(bloc);
  let voisin = suivant(editor.getTextCursorPosition().block);
  while (voisin && voisin.content === undefined) {
    voisin = suivant(voisin);
  }
  if (!voisin || !Array.isArray(voisin.content)) {
    return false;
  }
  editor.setTextCursorPosition(voisin, sens === 'down' ? 'start' : 'end');
  return true;
};

// --- Frappe et collage ----------------------------------------------------------

/**
 * Début de ligne suivi d'une espace : c'est là que se déclenchent les
 * raccourcis Markdown de l'éditeur (« # », « - », « 1. », « > », « [ ] »,
 * mais aussi un guillemet « « »), qui changeraient le type du bloc.
 */
const DEBUT_RACCOURCI = /^\s?(\S+|\[\s*\])$/;

/** Texte de la zone avant une position (mentions : un caractère neutre). */
const texteAvant = ({ selection: { $from } }: EditorState, position: number) =>
  $from.parent.textBetween(
    0,
    Math.max(0, position - $from.start()),
    undefined,
    '\ufffc',
  );

/** Entrée valide aussi ces raccourcis : elle va simplement à la ligne. */
const allerALaLigne = (editor: Editeur) => {
  const state = editor.prosemirrorState;
  if (
    !dansUneZone(state) ||
    !DEBUT_RACCOURCI.test(texteAvant(state, state.selection.from))
  ) {
    return false;
  }
  editor.prosemirrorView?.dispatch(
    state.tr
      .replaceSelectionWith(state.schema.nodes.hardBreak.create())
      .scrollIntoView(),
  );
  return true;
};

const saisir = (
  vue: EditorView,
  debut: number,
  fin: number,
  texte: string,
): boolean => {
  if (!dansUneZone(vue.state)) {
    return false;
  }
  const avant = texteAvant(vue.state, debut);
  const raccourci =
    (/^\s$/.test(texte) && DEBUT_RACCOURCI.test(avant)) ||
    (texte === '-' && avant === '--') || // « --- » : séparateur
    (texte === '`' && avant === '``'); // « ``` » : bloc de code
  if (!raccourci) {
    return false;
  }
  vue.dispatch(vue.state.tr.insertText(texte, debut, fin).scrollIntoView());
  return true;
};

/**
 * Texte de plusieurs blocs sur les lignes d'une seule zone : le texte et ses
 * marques (gras, liens…), les mentions ; les images et tableaux sont omis.
 */
export const enLignes = (blocs: Node[], state: EditorState): Node[] => {
  const zone = state.selection.$from.parent.type;
  const saut = state.schema.nodes.hardBreak;
  const lignes: Node[][] = [];
  const parcourir = (noeud: Node) => {
    if (!noeud.isTextblock) {
      noeud.forEach(parcourir);
      return;
    }
    const ligne: Node[] = [];
    noeud.forEach((enfant) => {
      if (zone.contentMatch.matchType(enfant.type)) {
        ligne.push(
          enfant.mark(
            enfant.marks.filter(({ type }) => zone.allowsMarkType(type)),
          ),
        );
      }
    });
    if (ligne.length) {
      lignes.push(ligne);
    }
  };
  blocs.forEach(parcourir);
  return lignes.flatMap((ligne, i) => (i ? [saut.create(), ...ligne] : ligne));
};

/**
 * Coller dans une zone : ce qui ferait plusieurs blocs (ou un titre, une
 * liste…) va à la ligne dans la zone, au lieu de la couper en deux. Le reste
 * (une ligne de texte, un lien de document, un fichier, une page de garde
 * entière) suit le collage de Docs.
 */
const coller = (editor: Editeur, vue: EditorView, ev: ClipboardEvent) => {
  const presse = ev.clipboardData;
  if (!vue.editable || !presse || !dansUneZone(vue.state)) {
    return false;
  }
  const html =
    presse.getData('blocknote/html') || presse.getData('text/html') || '';
  const texte = presse.getData('text/plain').replace(/\r\n?/g, '\n').trim();
  if (
    html.includes(`data-content-type="${TYPE_ZONE}"`) ||
    html.includes(`data-content-type="${TYPE_EMBLEME}"`) ||
    (!html && (!texte || presse.files.length))
  ) {
    return false;
  }

  const { schema } = vue.state;
  let contenu: Node[] = [];
  if (html) {
    const blocs = editor.tryParseHTMLToBlocks(html);
    if (
      !blocs.length ||
      (blocs.length === 1 &&
        blocs[0].type === 'paragraph' &&
        !blocs[0].children.length)
    ) {
      return false;
    }
    contenu = enLignes(
      blocs.map((bloc) => blockToNode(bloc, schema)),
      vue.state,
    );
  }
  if (!contenu.length) {
    // Le texte seul, tel qu'il est écrit (l'éditeur lirait « # » ou « - » comme
    // un titre ou une liste) ; un mot ou une adresse suit le collage de Docs.
    if (!texte || (!html && !/\s/.test(texte))) {
      return false;
    }
    const lignes = texte.split(/\s*\n\s*/).filter(Boolean);
    contenu = lignes.flatMap((ligne, i) => [
      ...(i ? [schema.nodes.hardBreak.create()] : []),
      schema.text(ligne),
    ]);
  }
  ev.preventDefault();
  vue.dispatch(
    vue.state.tr
      .replaceSelection(new Slice(Fragment.from(contenu), 0, 0))
      .scrollIntoView(),
  );
  return true;
};

/** Raccourcis de l'éditeur qui changent le type du bloc ou l'imbriquent. */
const RACCOURCIS_DE_BLOC = [
  ...[0, 1, 2, 3, 4, 5, 6].map((niveau) => `Mod-Alt-${niveau}`),
  ...[6, 7, 8, 9].map((chiffre) => `Mod-Shift-${chiffre}`),
  'Mod-Alt-c',
  'Mod-Alt-q',
  'Tab',
  'Shift-Tab',
];

type Raccourci = (contexte: { editor: Editeur }) => boolean;

const deLaGarde = (bloc?: { type: string }) =>
  bloc?.type === TYPE_ZONE || bloc?.type === TYPE_EMBLEME;

/**
 * Retour arrière au début d'une zone : sans effet, sauf si elle est seule (le
 * reste de la page de garde a été supprimé) ; elle redevient un paragraphe.
 */
const reculer: Raccourci = ({ editor }) => {
  if (!curseurAuBord(editor.prosemirrorState, 'debut')) {
    return false;
  }
  const { block, prevBlock, nextBlock } = editor.getTextCursorPosition();
  if (!deLaGarde(prevBlock) && !deLaGarde(nextBlock)) {
    editor.updateBlock(block, { type: 'paragraph' });
  }
  return true;
};

/** Suppr à la fin d'une zone ne supprime ni ne fusionne la suivante. */
const supprimer: Raccourci = ({ editor }) =>
  curseurAuBord(editor.prosemirrorState, 'fin');

export const PageDeGardeClavier = createExtension(({ editor }) => ({
  key: 'dssn-page-garde-clavier',
  // Avant les raccourcis et le collage ordinaires de l'éditeur.
  runsBefore: ['default'],
  keyboardShortcuts: {
    ArrowDown: ({ editor }) => deplacer(editor, 'down'),
    ArrowUp: ({ editor }) => deplacer(editor, 'up'),
    Enter: ({ editor }) => allerALaLigne(editor),
    Backspace: reculer,
    'Mod-Backspace': reculer,
    'Alt-Backspace': reculer,
    'Shift-Backspace': reculer,
    Delete: supprimer,
    'Mod-Delete': supprimer,
    'Alt-Delete': supprimer,
    ...Object.fromEntries(
      RACCOURCIS_DE_BLOC.map((touche): [string, Raccourci] => [
        touche,
        ({ editor }) => dansUneZone(editor.prosemirrorState),
      ]),
    ),
  },
  prosemirrorPlugins: [
    new Plugin({
      props: {
        handleTextInput: saisir,
        handleDOMEvents: {
          paste: (vue, ev) => coller(editor, vue, ev),
        },
      },
    }),
  ],
}));
