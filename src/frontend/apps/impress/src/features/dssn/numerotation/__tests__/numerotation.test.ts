import { BlockNoteEditor } from '@blocknote/core';
import { DOCXExporter } from '@blocknote/xl-docx-exporter';
import { Packer } from 'docx';
import JSZip from 'jszip';
import { afterEach, describe, expect, it } from 'vitest';

import { blockNoteSchema } from '@/docs/doc-editor/components/BlockNoteEditor';
import { DocsPDFExporter } from '@/docs/doc-export/exporterPDF';
import { getDocxDocsSchemaMappings } from '@/docs/doc-export/mappingDocx';
import { getPdfDocsSchemaMappings } from '@/docs/doc-export/mappingPDF';

import {
  couvertureODT,
  numeroterODT,
  optionsPDF,
  piedODT,
  sectionWord,
} from '../export';
import {
  numerotationDe,
  preparerExport,
  tailleGarde,
  useNumerotation,
} from '../preparer';

const garde = [
  { type: 'gardeTexte', props: { zone: 'republique' }, content: 'Sénégal' },
  { type: 'gardeTexte', props: { zone: 'devise' }, content: 'Un but' },
];
const saut = { type: 'pageBreak' };
const texte = { type: 'paragraph', content: 'Texte' };
const document_ = (blocs: any[]) => {
  const editor = BlockNoteEditor.create({ schema: blockNoteSchema });
  editor.replaceBlocks(editor.document, blocs);
  return editor.document;
};
const numeroter = (active = true) => useNumerotation.getState().regler(active);

afterEach(() => numeroter(false));

describe('numérotation : page de garde', () => {
  it('ne reconnaît que la page de garde en tête, suivie d’un saut', () => {
    const blocs = document_([...garde, saut, texte]);
    expect(tailleGarde(blocs)).toBe(2);
    expect(tailleGarde([null, ...blocs])).toBe(0);
    expect(tailleGarde([texte, ...garde, saut])).toBe(0);
    expect(tailleGarde([...garde, texte])).toBe(0);
    expect(tailleGarde([])).toBe(0);
  });

  it('ignore une page de garde où rien ne s’imprime', () => {
    const vide = { type: 'gardeTexte', props: { zone: 'date' } };
    expect(tailleGarde(document_([vide, saut, texte]))).toBe(0);
    expect(tailleGarde(document_([vide, garde[0], saut]))).toBe(2);
    expect(tailleGarde(document_([{ type: 'gardeEmbleme' }, saut]))).toBe(1);
  });

  it('garde le choix fait au clic si la fenêtre se ferme ensuite', async () => {
    numeroter();
    let finir: (blocs: any[]) => void = () => undefined;
    const attente = new Promise<any[]>((resolve) => (finir = resolve));
    const prepare = preparerExport('pdf', attente);
    numeroter(false);
    finir(document_([...garde, saut, texte]));
    const blocs = await prepare;
    expect(numerotationDe(blocs)).toEqual({ garde: true });
    expect(optionsPDF(blocs)).toHaveProperty('footer');

    // Et l'inverse : rien ne s'ajoute à un export lancé sans numéros.
    const sans = preparerExport('pdf', Promise.resolve(blocs));
    numeroter();
    expect(optionsPDF(await sans)).toEqual({});
  });

  it('ne change rien quand la case est décochée', async () => {
    const blocs = document_([...garde, saut, texte]);
    for (const format of ['pdf', 'docx', 'odt']) {
      const prepare = await preparerExport(format, blocs);
      expect(prepare).toEqual(blocs);
      expect(optionsPDF(prepare)).toEqual({});
      expect(sectionWord(prepare)).toEqual({});
      const fichier = new Blob(['x']);
      expect(await numeroterODT(fichier, prepare)).toBe(fichier);
    }
  });

  it('ne modifie pas le document de l’éditeur', async () => {
    numeroter();
    const blocs = document_([...garde, saut, texte]);
    const avant = JSON.stringify(blocs);
    await preparerExport('pdf', blocs);
    await preparerExport('docx', blocs);
    expect(JSON.stringify(blocs)).toBe(avant);
  });
});

describe('numérotation : PDF', () => {
  const versTypst = async (blocs: any[]) => {
    const prepare = await preparerExport('pdf', document_(blocs));
    return new DocsPDFExporter(
      blockNoteSchema,
      getPdfDocsSchemaMappings(new Map(), 'x'),
    ).toTypst(prepare, optionsPDF(prepare));
  };

  it('numérote à partir de 0 sur la page de garde', async () => {
    numeroter();
    const typst = await versTypst([...garde, saut, texte]);
    expect(typst).toContain('footer: [');
    expect(typst.match(/counter\(page\)\.update\(0\)/g)).toHaveLength(1);
  });

  it('numérote à partir de 1 sans page de garde', async () => {
    numeroter();
    const typst = await versTypst([texte]);
    expect(typst).toContain('footer: [');
    expect(typst).not.toContain('update(0)');
  });
});

describe('numérotation : Word', () => {
  const versWord = async (blocs: any[]) => {
    const exporter = new DOCXExporter(
      blockNoteSchema as any,
      getDocxDocsSchemaMappings(new Map(), 'x') as any,
    );
    (exporter as any).getFonts = () => Promise.resolve([]);
    const prepare = (await preparerExport('docx', document_(blocs))) as any;
    const doc = await exporter.toDocxJsDocument(prepare, {
      sectionOptions: sectionWord(prepare),
      documentOptions: {},
    });
    const zip = await JSZip.loadAsync(await Packer.toArrayBuffer(doc));
    return {
      corps: await zip.file('word/document.xml')!.async('string'),
      pied: await zip.file('word/footer1.xml')?.async('string'),
    };
  };

  it('met la page de garde dans sa section, sans pied de page', async () => {
    numeroter();
    const { corps, pied } = await versWord([...garde, saut, texte]);
    const [couverture, suite, ...reste] = corps.match(
      /<w:sectPr[\s\S]*?<\/w:sectPr>/g,
    )!;
    expect(reste).toHaveLength(0);
    expect(couverture).not.toContain('footerReference');
    expect(suite).toContain('footerReference');
    expect(suite).toContain('w:start="1"');
    expect(corps).not.toContain('w:type="page"');
    expect(pied).toMatch(/PAGE[\s\S]*SECTIONPAGES/);
  });

  it('ferme la section après un bloc imbriqué sous la dernière zone', async () => {
    numeroter();
    const { corps } = await versWord([
      garde[0],
      { ...garde[1], children: [{ type: 'paragraph', content: 'Imbriqué' }] },
      saut,
      texte,
    ]);
    const section = corps.indexOf('<w:sectPr');
    expect(corps.indexOf('Imbriqué')).toBeGreaterThan(0);
    expect(corps.indexOf('Imbriqué')).toBeLessThan(section);
    expect(corps.indexOf('Texte')).toBeGreaterThan(section);
  });

  it('garde une seule section sans page de garde', async () => {
    numeroter();
    const { corps, pied } = await versWord([texte]);
    expect(pied).toContain('NUMPAGES');
    expect(corps.match(/<w:sectPr/g)).toHaveLength(1);
  });
});

describe('numérotation : ODT', () => {
  const ns =
    'xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"';
  const styles = `<office:document-styles ${ns}><office:automatic-styles/><office:master-styles><style:master-page style:name="Standard" style:page-layout-name="Mpm1"/></office:master-styles></office:document-styles>`;

  it('ajoute un pied de page, et un modèle sans pied pour la garde', () => {
    const sans = piedODT(styles, false);
    expect(sans).toContain('<text:page-count');
    expect(sans).not.toContain('Couverture');
    const avec = piedODT(styles, true);
    expect(avec).toContain('text:ref-name="fin-du-document"');
    expect(avec.match(/<style:footer/g)).toHaveLength(1);
  });

  it('commence la page de garde au numéro 0', () => {
    const xml = couvertureODT(
      `<office:document-content ${ns}><office:automatic-styles><style:style style:name="S1" style:family="paragraph"/></office:automatic-styles><office:body><office:text><text:p text:style-name="S1">a</text:p><text:p text:style-name="S1">b</text:p></office:text></office:body></office:document-content>`,
    );
    expect(xml).toContain('style:master-page-name="Couverture"');
    expect(xml).toContain('style:page-number="0"');
    expect(xml).toMatch(/b<text:bookmark text:name="fin-du-document"/);
    expect(xml.match(/text:style-name="PremierDeCouverture"/g)).toHaveLength(1);
  });

  it('rend le fichier inchangé s’il n’a pas la forme attendue', () => {
    expect(piedODT('<a/>', true)).toBe('<a/>');
    expect(couvertureODT('<a/>')).toBe('<a/>');
    // XML illisible : surtout ne pas rendre un document tronqué.
    for (const xml of ['<a><b></a>', '<a>\u0001</a>', '']) {
      expect(piedODT(xml, true)).toBe(xml);
      expect(couvertureODT(xml)).toBe(xml);
    }
  });

  it('numérote tout si la page de garde ne peut pas être repérée', async () => {
    numeroter();
    const prepare = await preparerExport(
      'odt',
      document_([...garde, saut, texte]),
    );
    const zip = new JSZip();
    zip.file('mimetype', 'application/vnd.oasis.opendocument.text');
    zip.file('styles.xml', styles);
    zip.file('content.xml', '<a><b></a>');
    const sortie = await JSZip.loadAsync(
      await (
        await numeroterODT(
          new Blob([await zip.generateAsync({ type: 'arraybuffer' })]),
          prepare,
        )
      ).arrayBuffer(),
    );
    expect(await sortie.file('content.xml')!.async('string')).toBe(
      '<a><b></a>',
    );
    const pied = await sortie.file('styles.xml')!.async('string');
    expect(pied).toContain('<text:page-count');
    expect(pied).not.toContain('fin-du-document');
  });
});
