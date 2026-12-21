import { BlockNoteEditor } from '@blocknote/core';
import { DOCXExporter } from '@blocknote/xl-docx-exporter';
import { Packer } from 'docx';
import JSZip from 'jszip';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { blockNoteSchema } from '@/docs/doc-editor/components/BlockNoteEditor';
import { DocsPDFExporter } from '@/docs/doc-export/exporterPDF';
import { getDocxDocsSchemaMappings } from '@/docs/doc-export/mappingDocx';
import { getPdfDocsSchemaMappings } from '@/docs/doc-export/mappingPDF';

import { avecSignet } from '../export';
import { emboiter, preparerSommaire, titresDe } from '../titres';

const titre = (level: unknown, text: string, id = text) => ({
  id,
  type: 'heading',
  props: { level },
  content: [{ type: 'text', text, styles: {} }],
  children: [],
});
const editeur = (blocs: any[]) => {
  const editor = BlockNoteEditor.create({ schema: blockNoteSchema });
  editor.replaceBlocks(editor.document, blocs);
  return editor;
};
const versTypst = (blocs: any[]) =>
  new DocsPDFExporter(
    blockNoteSchema,
    getPdfDocsSchemaMappings(new Map(), 'x'),
  ).toTypst(preparerSommaire(editeur(blocs).document));

describe('sommaire : titres du document', () => {
  it('prend les niveaux 1 à 3, liens et blocs imbriqués compris', () => {
    expect(
      titresDe([
        titre(1, 'Recettes'),
        { type: 'paragraph', content: [], children: [titre(2, 'Impôts')] },
        titre(4, 'Trop profond'),
        titre(1, '   '),
        {
          ...titre(3, '', 'lien'),
          content: [
            { type: 'text', text: 'Voir ' },
            { type: 'link', content: [{ type: 'text', text: 'le site' }] },
          ],
        },
      ]).map(({ niveau, texte }) => [niveau, texte]),
    ).toEqual([
      [1, 'Recettes'],
      [2, 'Impôts'],
      [3, 'Voir le site'],
    ]);
  });

  it('garde le nom des personnes et le libellé des renvois', () => {
    const bloc = (content: any[]) => [{ ...titre(1, ''), content }];
    const texte = (content: any[]) => titresDe(bloc(content))[0]?.texte;
    const personne = {
      type: 'userMentionInline',
      props: { userId: 'u', fullName: 'Awa Ndiaye' },
    };
    const renvoi = {
      type: 'interlinkingLinkInline',
      props: { docId: 'd', label: 'Annexe' },
    };
    expect(texte([{ type: 'text', text: 'Avis de ' }, personne])).toBe(
      'Avis de Awa Ndiaye',
    );
    expect(texte([renvoi])).toBe('Annexe');
    expect(texte([{ type: 'userMentionInline' }])).toBeUndefined();
  });

  it('ignore les blocs abîmés', () => {
    expect(
      titresDe([null, 'x', {}, { type: 'heading' }, titre('abc', 'A')]),
    ).toEqual([]);
  });

  it('emboîte les titres, même si un niveau manque', () => {
    const arbre = emboiter(
      titresDe([titre(3, 'a'), titre(1, 'b'), titre(3, 'c'), titre(2, 'd')]),
    );
    expect(arbre.map((x) => [x.texte, x.sous.map((y) => y.texte)])).toEqual([
      ['a', []],
      ['b', ['c', 'd']],
    ]);
  });
});

describe('sommaire : exports', () => {
  const page = [{ type: 'sommaire' }, { type: 'pageBreak' }];

  it('retire un sommaire vide et son saut de page', () => {
    const blocs = [...page, { type: 'paragraph', content: 'x' }];
    expect(preparerSommaire(blocs)).toEqual([blocs[2]]);
    // Le document d'origine n'est pas modifié.
    expect(blocs).toHaveLength(3);
  });

  it('garde le saut de page si le sommaire vide n’est pas seul', () => {
    const p = { type: 'paragraph', content: 'x' };
    expect(preparerSommaire([p, ...page, p])).toEqual([p, page[1], p]);
    expect(preparerSommaire([p, page[1], ...page, p])).toEqual([p, page[1], p]);
  });

  it('change les titres blancs en paragraphes, seulement avec un sommaire', () => {
    const blocs = [titre(1, '  '), titre(1, 'A')];
    expect(preparerSommaire(blocs)).toEqual(blocs);
    expect(preparerSommaire([...page, ...blocs])[2]).toMatchObject({
      type: 'paragraph',
      content: [],
    });
  });

  it('écrit la table des matières de Typst', async () => {
    const typst = await versTypst([
      ...page,
      { type: 'heading', props: { level: 1 }, content: 'Recettes' },
    ]);
    expect(typst).toContain('#outline(title: none, depth: 3');
    expect(typst).not.toMatch(/\[#pagebreak/);
  });

  it('écrit la table des matières de Word, déjà remplie', async () => {
    const exporter = new DOCXExporter(
      blockNoteSchema as any,
      getDocxDocsSchemaMappings(new Map(), 'x') as any,
    );
    (exporter as any).getFonts = () => Promise.resolve([]);
    const doc = await exporter.toDocxJsDocument(
      preparerSommaire(
        editeur([
          ...page,
          { type: 'heading', props: { level: 1 }, content: 'Recettes' },
        ]).document,
      ) as any,
    );
    const zip = await JSZip.loadAsync(await Packer.toArrayBuffer(doc));
    const xml = await zip.file('word/document.xml')!.async('string');
    expect(xml).toMatch(/instrText[^>]*>TOC [^<]*1-3/);
    expect(xml.match(/Recettes/g)).toHaveLength(2);
  });

  it('écrit les titres en Markdown, sur des niveaux emboîtés', () => {
    const markdown = editeur([
      ...page,
      { type: 'heading', props: { level: 1 }, content: 'Recettes' },
      { type: 'heading', props: { level: 2 }, content: 'Impôts' },
    ]).blocksToMarkdownLossy();
    expect(markdown).toMatch(/[*-] +Recettes\s+[*-] +Impôts/);
  });

  it('ne fait pas échouer le Markdown sans titre', () => {
    expect(() => editeur(page).blocksToMarkdownLossy()).not.toThrow();
  });

  it('pose un signet dans le titre ODT sans perdre son contenu', () => {
    const h = avecSignet('a1', React.createElement('text:h', {}, 'Recettes'));
    const enfants = (h as any).props.children;
    expect(enfants[0].props['text:name']).toBe('titre-a1');
    expect(enfants[1]).toBe('Recettes');
  });
});
