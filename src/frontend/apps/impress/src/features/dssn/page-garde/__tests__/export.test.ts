import { BlockNoteEditor } from '@blocknote/core';
import { beforeEach, describe, expect, it } from 'vitest';

import { blockNoteSchema } from '@/docs/doc-editor/components/BlockNoteEditor';
import { DocsPDFExporter } from '@/docs/doc-export/exporterPDF';
import { getPdfDocsSchemaMappings } from '@/docs/doc-export/mappingPDF';
import { Doc } from '@/docs/doc-management';
import { useDocStore } from '@/docs/doc-management/stores/useDocStore';

import { CADRE, EMBLEME, FILET, IMAGE_DATE, tailleImage } from '../config';
import { ECART_DOCS, drapeauTypst, emblemeTypst, zoneTypst } from '../export';
import { blocsPageDeGardeMinistere } from '../menu';

/** Les blocs du modèle, tels que l'éditeur les enregistre. */
const pageDeGarde = (ministere = '') => {
  const editor = BlockNoteEditor.create({ schema: blockNoteSchema });
  const blocs = blocsPageDeGardeMinistere();
  blocs[3] = { ...blocs[3], content: ministere };

  editor.replaceBlocks(editor.document, blocs as any);
  return editor.document;
};

const versTypst = (document: ReturnType<typeof pageDeGarde>) =>
  new DocsPDFExporter(
    blockNoteSchema,
    getPdfDocsSchemaMappings(new Map(), 'Image unavailable'),
  ).toTypst(document);

describe('page de garde : modèle', () => {
  it('suit l’ordre du modèle ministère et finit par un saut de page', () => {
    const blocs = blocsPageDeGardeMinistere();
    expect(
      blocs.map(
        (b) => (b.props as { zone?: string } | undefined)?.zone ?? b.type,
      ),
    ).toEqual([
      'republique',
      'devise',
      'gardeEmbleme',
      'ministere',
      'direction',
      'cadre',
      'date',
      'pageBreak',
      'sommaire',
      'pageBreak',
      'paragraph',
    ]);
  });

  it('met le titre du document dans le cadre', () => {
    const cadre = blocsPageDeGardeMinistere()[5];
    expect(cadre.content).toEqual([{ type: 'titreDocument', props: {} }]);
  });
});

describe('page de garde : PDF (Typst)', () => {
  beforeEach(() => {
    useDocStore.setState({
      currentDoc: { title: 'Rapport « trimestriel » \\ #1' } as Doc,
    });
  });

  it('écrit le titre courant du document, échappé pour Typst', async () => {
    const typst = await versTypst(pageDeGarde());
    expect(typst).toContain('#upper[#"Rapport « trimestriel » \\\\ #1"]');
  });

  it('garde la mise en forme du texte saisi dans une zone', async () => {
    const typst = await versTypst(
      pageDeGarde([
        { type: 'text', text: 'Ministère ', styles: {} },
        { type: 'text', text: 'des Finances', styles: { bold: true } },
      ] as never),
    );
    expect(typst).toContain('Ministère ');
    expect(typst).toMatch(/strong|weight: "bold"/);
    expect(typst).toContain('des Finances');
  });

  it('ne met ni saut de page ni « above » dans les blocs de Docs', async () => {
    // Typst refuse un saut de page dans un conteneur, et ignore « above » en
    // tête de bloc : la page de garde commence par un bloc saut de page.
    const typst = await versTypst(pageDeGarde('Ministère'));
    expect(typst).not.toMatch(/\[#pagebreak/);
    expect(typst).not.toContain('above:');
  });

  it('complète l’écart de Docs entre deux blocs', () => {
    expect(zoneTypst('date', '#"Juin 2026"')).toContain(
      `#v(${200 - ECART_DOCS}pt)`,
    );
    // Un écart plus petit que celui de Docs n'ajoute rien.
    expect(zoneTypst('direction', '#"x"')).not.toContain('#v(');
  });

  it('encadre le titre d’une double bordure de 484 pt', () => {
    const cadre = zoneTypst('cadre', '#"Titre"');
    expect(cadre).toContain('rect(width: 484pt, stroke: 1.2pt, inset: 3pt');
    expect(cadre).toContain('#upper[#"Titre"]');
  });

  it('place l’image à gauche sans déplacer la date', () => {
    const date = zoneTypst('date', '#"Juin 2026"', 'image("a.png")');
    expect(date).toContain('place(bottom + left, image("a.png"))');
    expect(date).toContain('pad(left: 341pt');
    expect(date).toContain(`#v(${200 - ECART_DOCS}pt)`);
    // Une image sans date est quand même exportée.
    expect(zoneTypst('date', '', 'image("a.png")')).toContain('place(');
    expect(zoneTypst('date', '#"Juin 2026"')).not.toContain('place(');
  });

  it('fait descendre la date sous une image plus haute que le blanc', () => {
    expect(zoneTypst('date', '#"x"', 'image("a.png")', 250)).toContain(
      `#v(${200 + 70 - ECART_DOCS}pt)`,
    );
  });

  it('borne la taille de l’image et garde ses proportions', () => {
    expect(tailleImage(IMAGE_DATE, 800, 500)).toEqual({
      largeur: 240,
      hauteur: 150,
    });
    expect(tailleImage(IMAGE_DATE, 800, 500, 120)).toEqual({
      largeur: 120,
      hauteur: 75,
    });
    expect(tailleImage(IMAGE_DATE, 800, 400, 9999).largeur).toBeCloseTo(325);
    expect(tailleImage(IMAGE_DATE, 500, 1000, 300).hauteur).toBeCloseTo(200);
    expect(tailleImage(IMAGE_DATE, 800, 500, 1).largeur).toBeCloseTo(36);
  });

  it('place la bande de pied par rapport à la page', () => {
    const embleme = emblemeTypst();
    expect(embleme).toContain('here().position()');
    expect(embleme).toContain('dy: 837pt - p.y');
    // Le drapeau est dessiné : trois bandes et l'étoile.
    expect(embleme.match(/rect\(width: 27pt/g)).toHaveLength(3);
    expect(embleme).toContain('polygon(');
  });

  it('agrandit le drapeau et son étoile, sur une hauteur bornée', () => {
    expect(tailleImage(EMBLEME, 3, 2).largeur).toBeCloseTo(EMBLEME.largeur);
    expect(tailleImage(EMBLEME, 3, 2, 999).hauteur).toBeCloseTo(90);
    const drapeau = drapeauTypst(120);
    expect(drapeau).toContain('box(width: 120pt, height: 80pt');
    expect(drapeau.match(/rect\(width: 40pt/g)).toHaveLength(3);
    expect(drapeau).toContain('(60pt, 24pt)');
  });

  it('règle la largeur des filets, sans dépasser le cadre', () => {
    const tiers = /rect\(width: 50pt, height: 3pt/g;
    expect(emblemeTypst('', 150).match(tiers)).toHaveLength(3);
    expect(zoneTypst('cadre', '#"x"', '', 0, 150).match(tiers)).toHaveLength(3);
    expect(emblemeTypst()).toContain('rect(width: 21.33pt, height: 3pt');
    expect(tailleImage(FILET, 3, 2, 9999).largeur).toBeCloseTo(484);
  });

  it('règle la largeur du cadre', () => {
    expect(zoneTypst('cadre', '#"x"', '', 0, 0, 300)).toContain(
      'rect(width: 300pt, stroke',
    );
    expect(tailleImage(CADRE, 3, 2, 10).largeur).toBeCloseTo(160);
  });

  it('utilise le logo à la place du drapeau', () => {
    const embleme = emblemeTypst('box(image("logo.png"))');
    expect(embleme).toContain('box(image("logo.png"))');
    expect(embleme).not.toContain('polygon(');
  });
});
