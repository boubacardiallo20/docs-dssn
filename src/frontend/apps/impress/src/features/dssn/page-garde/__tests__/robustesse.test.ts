import { BlockNoteEditor } from '@blocknote/core';
import { TextSelection } from '@tiptap/pm/state';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { blockNoteSchema } from '@/docs/doc-editor/components/BlockNoteEditor';
import { DocsPDFExporter } from '@/docs/doc-export/exporterPDF';
import { getPdfDocsSchemaMappings } from '@/docs/doc-export/mappingPDF';

import {
  CADRE,
  EMBLEME,
  FILET,
  emblemeValide,
  imageValide,
  largeurValide,
  tailleImage,
  zoneValidee,
} from '../config';
import {
  blocsPageDeGardeMinistere,
  getPageDeGardeSlashMenuItems,
} from '../menu';

const nouvelEditeur = (blocs: any[] = blocsPageDeGardeMinistere()) => {
  const editor = BlockNoteEditor.create({ schema: blockNoteSchema });
  editor.replaceBlocks(editor.document, blocs);
  return editor;
};

describe('page de garde : valeurs lues dans le document', () => {
  it.each([NaN, Infinity, -5, 0, '120', null, undefined, {}])(
    'ignore la largeur %s',
    (valeur) => {
      expect(largeurValide(CADRE, valeur)).toBe(0);
    },
  );

  it('ramène une largeur excessive dans ses limites', () => {
    expect(largeurValide(FILET, 1e9)).toBe(484);
    expect(largeurValide(EMBLEME, 0.01)).toBe(36);
  });

  it.each([
    'javascript:alert(1)',
    'data:image/svg+xml,<svg onload=alert(1)>',
    'file:///etc/passwd',
    'http://exemple.sn/../../x.png',
    null,
    42,
    '',
  ])('refuse l’adresse d’image %s', (url) => {
    expect(imageValide(url)).toBe('');
  });

  it('accepte l’adresse d’un fichier de Docs', () => {
    const url = 'http://localhost:8083/media/a1/attachments/b2.png';
    expect(imageValide(url)).toBe(url);
    expect(emblemeValide({ logo: url }).logo).toBe(url);
  });

  it('garde le texte d’une zone inconnue, dans une mise en forme neutre', () => {
    expect(zoneValidee({ zone: 'pirate', image: 'http://x.sn/a.png' })).toEqual(
      {
        zone: 'direction',
        image: '',
        largeurImage: 0,
        largeurCadre: 0,
        largeurFilet: 0,
      },
    );
  });

  it('donne une taille finie à une image sans dimensions', () => {
    for (const [l, h] of [
      [0, 0],
      [NaN, 10],
      [10, -1],
    ]) {
      expect(tailleImage(EMBLEME, l, h, 50)).toEqual({
        largeur: EMBLEME.largeur,
        hauteur: EMBLEME.hauteur,
      });
    }
  });

  it('exporte en PDF un document aux valeurs abîmées', async () => {
    const blocs = nouvelEditeur().document.map((bloc: any) => ({
      ...bloc,
      props: {
        ...bloc.props,
        ...(bloc.type === 'gardeTexte' && {
          largeurCadre: '9pt); #panic("',
          largeurFilet: NaN,
          largeurImage: -1,
          image: 'javascript:alert(1)',
        }),
        ...(bloc.type === 'gardeEmbleme' && {
          logo: 'javascript:alert(1)',
          largeurLogo: Infinity,
          largeurFilet: 1e12,
        }),
      },
    }));
    const typst = await new DocsPDFExporter(
      blockNoteSchema,
      getPdfDocsSchemaMappings(new Map(), 'Image unavailable'),
    ).toTypst(blocs as any);
    expect(typst).not.toMatch(/NaN|Infinity|panic|javascript|undefined/);
    expect(typst).toContain('rect(width: 484pt, stroke');
  });
});

describe('page de garde : exports Markdown et HTML, copie', () => {
  it('ne fait pas échouer l’export Markdown', () => {
    const markdown = nouvelEditeur().blocksToMarkdownLossy();
    expect(markdown).toContain('République du Sénégal');
    expect(markdown).toMatch(/^# /m);
  });

  it('écrit le logo, mais jamais une adresse dangereuse', () => {
    const avec = (logo: string) =>
      nouvelEditeur([
        { type: 'gardeEmbleme', props: { logo } },
      ]).blocksToHTMLLossy();
    expect(avec('http://exemple.sn/logo.png')).toContain('logo.png');
    // L’attribut data-logo garde la valeur, inerte : aucune image ne la charge.
    expect(avec('javascript:alert(1)')).not.toMatch(/src=|href=|<img/);
  });
});

describe('page de garde : clavier et collage', () => {
  let editor: ReturnType<typeof nouvelEditeur>;
  let racine: HTMLElement;

  const types = () =>
    editor.document.map((b: any) => b.props?.zone ?? b.type).join(' ');
  const zone = (nom: string) =>
    editor.document.find((b: any) => b.props?.zone === nom) as any;
  const texte = (nom: string) =>
    zone(nom)
      .content.map((c: any) => c.text ?? `<${c.type}>`)
      .join('');
  const aller = (nom: string, bord: 'start' | 'end' = 'end') =>
    editor.setTextCursorPosition(zone(nom), bord);
  const vue = () => editor.prosemirrorView;
  const touche = (key: string, options: KeyboardEventInit = {}) =>
    vue().dom.dispatchEvent(
      new KeyboardEvent('keydown', {
        key,
        bubbles: true,
        cancelable: true,
        ...options,
      }),
    );
  /** Frappe caractère par caractère, comme le fait le navigateur. */
  const taper = (saisie: string) => {
    for (const c of saisie) {
      const { from, to } = vue().state.selection;
      const pris = vue().someProp('handleTextInput', (f) =>
        f(vue(), from, to, c, () => vue().state.tr.insertText(c, from, to)),
      );
      if (!pris) {
        vue().dispatch(vue().state.tr.insertText(c, from, to));
      }
    }
  };
  const coller = (donnees: Record<string, string>) => {
    const ev = new Event('paste', { bubbles: true, cancelable: true });
    Object.assign(ev, {
      clipboardData: {
        types: Object.keys(donnees),
        files: [],
        getData: (type: string) => donnees[type] ?? '',
      },
    });
    vue().dom.dispatchEvent(ev);
  };

  let depart: string;
  beforeEach(() => {
    editor = nouvelEditeur();
    racine = document.createElement('div');
    document.body.append(racine);
    editor.mount(racine);
    depart = types();
  });
  afterEach(() => {
    editor.unmount();
    racine.remove();
  });

  it('Retour arrière au début d’une zone ne supprime rien', () => {
    editor.updateBlock(zone('ministere'), { content: 'Finances' });
    aller('ministere', 'start');
    touche('Backspace');
    aller('direction', 'start'); // zone vide
    touche('Backspace');
    expect(types()).toBe(depart);
    expect(texte('ministere')).toBe('Finances');
  });

  it('Suppr à la fin d’une zone ne fusionne pas la suivante', () => {
    aller('republique');
    touche('Delete');
    aller('devise');
    touche('Delete');
    expect(types()).toBe(depart);
    expect(texte('republique')).toBe('République du Sénégal');
  });

  it.each([
    '# ',
    '## ',
    '- ',
    '* ',
    '+ ',
    '1. ',
    '> ',
    '« ',
    '[ ] ',
    '[] ',
    '[x] ',
    '--- ',
    '``` ',
    '```js ',
  ])('écrit « %s » au lieu de changer la zone de type', (saisie) => {
    aller('direction');
    taper(`${saisie}suite`);
    expect(types()).toBe(depart);
    expect(texte('direction')).toBe(`${saisie}suite`);
  });

  it.each(['```', '#', '1.', '---', 'Budget'])(
    'Entrée après « %s » va à la ligne dans la zone',
    (saisie) => {
      aller('direction');
      taper(saisie);
      touche('Enter', { keyCode: 13 });
      taper('suite');
      expect(types()).toBe(depart);
      expect(texte('direction')).toBe(`${saisie}\nsuite`);
    },
  );

  it('une zone restée seule redevient un paragraphe', () => {
    editor.replaceBlocks(editor.document, [
      { type: 'gardeTexte', props: { zone: 'devise' } },
    ] as any);
    aller('devise', 'start');
    touche('Backspace');
    expect(types()).toBe('paragraph');
  });

  it('laisse les raccourcis Markdown hors de la page de garde', () => {
    const fin = editor.document[editor.document.length - 1];
    editor.setTextCursorPosition(fin, 'end');
    taper('# Titre');
    expect(types()).toBe(depart.replace(/paragraph$/, 'heading'));
  });

  it('garde les raccourcis de texte (gras) dans une zone', () => {
    aller('direction');
    taper('un **mot**');
    expect(zone('direction').content).toContainEqual({
      type: 'text',
      text: 'mot',
      styles: { bold: true },
    });
  });

  it('neutralise les raccourcis qui changent le bloc ou l’imbriquent', () => {
    aller('direction');
    touche('1', { ctrlKey: true, altKey: true, keyCode: 49 });
    touche('7', { ctrlKey: true, shiftKey: true, keyCode: 55 });
    touche('Tab', { keyCode: 9 });
    touche('Tab', { shiftKey: true, keyCode: 9 });
    expect(types()).toBe(depart);
  });

  it('colle plusieurs lignes dans la zone sans la couper', () => {
    aller('direction');
    coller({ 'text/plain': 'Ligne 1\r\nLigne 2\n\n# Ligne 3\n' });
    expect(types()).toBe(depart);
    expect(texte('direction')).toBe('Ligne 1\nLigne 2\n# Ligne 3');
  });

  it('colle un contenu riche : texte et marques, sans changer de bloc', () => {
    aller('direction');
    coller({
      'text/plain': 'x',
      'text/html':
        '<h1>Titre <b>gras</b></h1><ul><li>un</li><li>deux</li></ul><script>alert(1)</script>',
    });
    expect(types()).toBe(depart);
    expect(texte('direction')).toBe('Titre gras\nun\ndeux');
    expect(zone('direction').content).toContainEqual({
      type: 'text',
      text: 'gras\n',
      styles: { bold: true },
    });
  });

  it('colle un titre seul dans une zone vide sans la remplacer', () => {
    aller('ministere');
    coller({ 'text/html': '<h2>Ministère</h2>', 'text/plain': 'Ministère' });
    expect(types()).toBe(depart);
    expect(texte('ministere')).toBe('Ministère');
  });

  it('remplace le texte sélectionné et colle une simple phrase', () => {
    aller('republique', 'start');
    const { $from } = vue().state.selection;
    vue().dispatch(
      vue().state.tr.setSelection(
        TextSelection.create(vue().state.doc, $from.start(), $from.end()),
      ),
    );
    coller({ 'text/plain': '- Pays de la Teranga' });
    expect(types()).toBe(depart);
    expect(texte('republique')).toBe('- Pays de la Teranga');
  });

  it('insère une seconde page de garde après la première', () => {
    aller('devise');
    getPageDeGardeSlashMenuItems(editor)[0].onItemClick();
    expect(types()).toBe(
      `${depart.replace(/ pageBreak sommaire.*$/, '')} pageBreak ${depart} pageBreak sommaire pageBreak paragraph`,
    );
  });

  it('insère au premier niveau, sans perdre les blocs imbriqués', () => {
    editor.replaceBlocks(editor.document, [
      {
        type: 'paragraph',
        children: [{ type: 'paragraph', content: 'enfant' }],
      },
    ] as any);
    editor.setTextCursorPosition(editor.document[0].children[0], 'end');
    getPageDeGardeSlashMenuItems(editor)[0].onItemClick();
    editor.setTextCursorPosition(editor.document[0], 'end');
    getPageDeGardeSlashMenuItems(editor)[0].onItemClick();
    expect(editor.document[0].children).toHaveLength(1);
    expect(
      editor.document.filter((b: any) => b.type === 'gardeEmbleme'),
    ).toHaveLength(2);
  });
});
