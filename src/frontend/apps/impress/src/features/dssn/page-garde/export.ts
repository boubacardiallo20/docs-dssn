/**
 * Exports de la page de garde, sur le modèle des blocs de Docs
 * (doc-export/blocks-mapping/callout*.ts, image*.ts). Le texte de chaque zone
 * passe par l'exporteur de Docs (gras, liens, mentions…) ; la mise en forme
 * de la zone (taille, capitales, cadre, position) est ajoutée autour.
 *
 * - PDF (Typst) : positions et tailles de config.ts, en points ;
 * - Word : paragraphes centrés, titre dans un tableau à double bordure ;
 * - ODT : styles de paragraphe par zone, titre encadré d'une double bordure.
 */
import { TypstExporter, strLit } from '@blocknote/xl-pdf-exporter';
import {
  AlignmentType,
  BorderStyle,
  ImageRun,
  Paragraph,
  type ParagraphChild,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import React from 'react';

import type {
  DocsBlockMappingPDF,
  DocsExporterDocx,
  DocsExporterODT,
  DocsExporterPDF,
} from '@/docs/doc-export/types';
import {
  convertBlobToPng,
  convertSvgToPng,
  odtRegisterParagraphStyleForBlock,
} from '@/docs/doc-export/utils';

import { titreDuDocument } from './blocs';
import {
  BANDE,
  CADRE,
  COULEURS,
  DATE_GAUCHE,
  DRAPEAU_SVG,
  EMBLEME,
  ETOILE,
  FILET,
  PAGE,
  TYPE_TITRE_DOCUMENT,
  ZONE_STYLE,
  Zone,
} from './config';

const pt = (n: number) => `${Number(n.toFixed(2))}pt`;

/**
 * Docs enveloppe chaque bloc exporté dans un `#block(inset: (top: 6.9pt,
 * bottom: 6.9pt))` (espacement des blocs à 0) : 13,8 pt séparent déjà deux
 * blocs. L'écart du modèle est complété par un `v()` en tête du bloc (un
 * `above:` y serait ignoré).
 */
export const ECART_DOCS = 13.8;
const ecart = (avant: number) => {
  const reste = avant - ECART_DOCS;
  return reste > 0
    ? `#v(${pt(reste)})
`
    : '';
};
const rgb = (hex: string) => `rgb(${strLit(hex)})`;

/** Décode la partie base64 d'une URL data:. */
const octets = (dataUrl: string) =>
  Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(',') + 1)), (c) =>
    c.charCodeAt(0),
  );

/** Logo téléversé converti en PNG, ou rien (le drapeau est alors utilisé). */
const logoPng = async (
  url: string,
  resoudre: (url: string) => Promise<Blob>,
  largeur: number,
) => {
  if (!url) {
    return undefined;
  }
  try {
    const blob = await resoudre(url);
    if (!blob.type.includes('image')) {
      return undefined;
    }
    return blob.type.includes('svg')
      ? await convertSvgToPng(await blob.text(), largeur)
      : await convertBlobToPng(blob, largeur);
  } catch {
    return undefined;
  }
};

// --- PDF (Typst) ------------------------------------------------------------

/** Drapeau dessiné en Typst (trois bandes et l'étoile), sans image. */
export const drapeauTypst = () => {
  const { largeur, hauteur } = EMBLEME;
  const echelle = largeur / 90;
  const bande = largeur / 3;
  const rect = (x: number, couleur: string) =>
    `place(dx: ${pt(x)}, rect(width: ${pt(bande)}, height: ${pt(hauteur)}, fill: ${rgb(couleur)}, stroke: none))`;
  const points = ETOILE.map(
    ([x, y]) => `(${pt(x * echelle)}, ${pt(y * echelle)})`,
  ).join(', ');
  return `box(width: ${pt(largeur)}, height: ${pt(hauteur)}, { ${rect(0, COULEURS.vert)}; ${rect(bande, COULEURS.or)}; ${rect(2 * bande, COULEURS.rouge)}; place(polygon(fill: ${rgb(COULEURS.vert)}, stroke: none, ${points})) })`;
};

const tricolore = (largeur: number, hauteur: number) => {
  const tiers = largeur / 3;
  const morceau = (couleur: string) =>
    `rect(width: ${pt(tiers)}, height: ${pt(hauteur)}, fill: ${rgb(couleur)}, stroke: none)`;
  return `stack(dir: ltr, ${morceau(COULEURS.vert)}, ${morceau(COULEURS.or)}, ${morceau(COULEURS.rouge)})`;
};

/**
 * Code Typst d'une zone, à partir de son contenu déjà converti en Typst.
 * Fonction pure, testée dans __tests__.
 */
export const zoneTypst = (zone: Zone, contenu: string) => {
  if (!contenu.trim()) {
    return '';
  }
  const s = ZONE_STYLE[zone];
  const options = [
    `size: ${pt(s.taille)}`,
    s.gras ? 'weight: "bold"' : '',
    s.italique ? 'style: "italic"' : '',
    s.couleur ? `fill: ${rgb(s.couleur)}` : '',
  ]
    .filter(Boolean)
    .join(', ');
  const corps = s.majuscules ? `#upper[${contenu}]` : contenu;
  const texte = `text(${options})[${zone === 'date' ? `#underline[${corps}]` : corps}]`;

  if (zone === 'cadre') {
    const cadre = `rect(width: ${pt(CADRE.largeur)}, stroke: 1.2pt, inset: 3pt, rect(width: 100%, stroke: 1.2pt, inset: (x: 14pt, y: 18pt), align(center, ${texte})))`;
    return `${ecart(s.avant)}#block(width: 100%, align(center, stack(dir: ttb, ${tricolore(FILET.largeur, FILET.epaisseur)}, v(${pt(CADRE.filetApres)}), ${cadre})))`;
  }
  if (zone === 'date') {
    return `${ecart(s.avant)}#block(width: 100%, inset: (left: ${pt(DATE_GAUCHE)}), ${texte})`;
  }
  return `${ecart(s.avant)}#block(width: 100%, align(center, ${texte}))`;
};

/** Code Typst du drapeau (ou du logo), du filet et de la bande de pied. */
export const emblemeTypst = (logo = '') => {
  // La bande de pied est placée par rapport à la page : `place` se repère sur
  // le bloc qui l'entoure, dont on retranche la position dans la page.
  const bande = `#context { let p = here().position(); place(top + left, dx: -p.x, dy: ${pt(PAGE.hauteur - BANDE.hauteur)} - p.y, ${tricolore(PAGE.largeur, BANDE.hauteur)}) }`;
  return `${bande}\n${ecart(EMBLEME.avant)}#block(width: 100%, align(center, stack(dir: ttb, ${logo || drapeauTypst()}, v(${pt(EMBLEME.filetAvant)}), ${tricolore(FILET.largeur, FILET.epaisseur)})))`;
};

export const blockMappingGardeTextePDF: DocsBlockMappingPDF<'gardeTexte'> = (
  block,
  exporter,
) =>
  zoneTypst(
    block.props.zone,
    exporter.transformInlineContent(block.content).join(''),
  );

export const blockMappingGardeEmblemePDF: DocsBlockMappingPDF<
  'gardeEmbleme'
> = async (block, exporter) => {
  const png = await logoPng(
    block.props.logo,
    (url) => exporter.resolveFile(url),
    EMBLEME.largeur * 4,
  );
  if (!png?.png) {
    return emblemeTypst();
  }
  const chemin = (
    exporter as unknown as TypstExporter<never, never, never>
  ).registerImageBytes(`${block.props.logo}|garde`, octets(png.png));
  return emblemeTypst(
    `box(width: ${pt(EMBLEME.largeur)}, height: ${pt(EMBLEME.hauteur)}, image(${strLit(chemin)}, width: 100%, height: 100%, fit: "contain"))`,
  );
};

export const inlineMappingTitreDocumentPDF: DocsExporterPDF['mappings']['inlineContentMapping']['titreDocument'] =
  () => `#${strLit(titreDuDocument())}`;

// --- Word -------------------------------------------------------------------

/** Points → vingtièmes de point (espacements Word). */
const twips = (points: number) => Math.round(points * 20);
/** Points → demi-points (tailles de police Word). */
const demi = (points: number) => Math.round(points * 2);

type ElementEnLigne = {
  type: string;
  text?: string;
  styles?: Record<string, unknown>;
  content?: ElementEnLigne[];
};

/**
 * Le texte de la zone en morceaux Word, avec la mise en forme de la zone et
 * celle du texte (gras, italique…). Les retours à la ligne sont gardés.
 */
const morceauxDocx = (
  zone: Zone,
  contenu: ElementEnLigne[],
  autre: (element: ElementEnLigne) => ParagraphChild[],
): ParagraphChild[] => {
  const s = ZONE_STYLE[zone];
  const morceaux: ParagraphChild[] = [];
  const texte = (valeur: string, styles: Record<string, unknown> = {}) =>
    valeur.split('\n').forEach((ligne, index) =>
      morceaux.push(
        new TextRun({
          text: ligne,
          break: index > 0 ? 1 : undefined,
          size: demi(s.taille),
          bold: s.gras || !!styles.bold,
          italics: s.italique || !!styles.italic,
          underline: zone === 'date' || styles.underline ? {} : undefined,
          strike: !!styles.strike,
          allCaps: s.majuscules,
          color: s.couleur?.slice(1),
        }),
      ),
    );
  const parcourir = (elements: ElementEnLigne[]) =>
    elements.forEach((element) => {
      if (element.type === 'text') {
        texte(element.text ?? '', element.styles);
      } else if (element.type === 'link') {
        parcourir(element.content ?? []);
      } else if (element.type === TYPE_TITRE_DOCUMENT) {
        texte(titreDuDocument());
      } else {
        morceaux.push(...autre(element));
      }
    });
  parcourir(contenu);
  return morceaux;
};

const filetDocx = (avant: number) =>
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: twips(avant), after: 0 },
    children: [COULEURS.vert, COULEURS.or, COULEURS.rouge].map(
      (couleur) =>
        new TextRun({ text: '━━', color: couleur.slice(1), size: demi(9) }),
    ),
  });

export const blockMappingGardeTexteDocx: DocsExporterDocx['mappings']['blockMapping']['gardeTexte'] =
  (block, exporter) => {
    const zone = block.props.zone;
    if (!block.content.length) {
      return [];
    }
    const s = ZONE_STYLE[zone];
    const morceaux = morceauxDocx(
      zone,
      block.content as ElementEnLigne[],
      (element) =>
        exporter.transformInlineContent([element] as typeof block.content),
    );

    if (zone === 'cadre') {
      const bordure = { style: BorderStyle.DOUBLE, size: 6, color: '161616' };
      const aucune = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
      return [
        filetDocx(s.avant),
        new Paragraph({ spacing: { before: twips(CADRE.filetApres - 12) } }),
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          borders: {
            top: bordure,
            bottom: bordure,
            left: bordure,
            right: bordure,
            insideHorizontal: aucune,
            insideVertical: aucune,
          },
          rows: [
            new TableRow({
              children: [
                new TableCell({
                  margins: {
                    top: twips(16),
                    bottom: twips(16),
                    left: twips(14),
                    right: twips(14),
                  },
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.CENTER,
                      spacing: { line: 360 },
                      children: morceaux,
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
      ];
    }

    return new Paragraph({
      alignment: zone === 'date' ? AlignmentType.LEFT : AlignmentType.CENTER,
      // Pour la date, l'écart du PDF moins la place prise par le cadre en Word.
      spacing: {
        before: twips(zone === 'date' ? s.avant * 0.8 : s.avant),
        after: 0,
      },
      indent: zone === 'date' ? { left: twips(DATE_GAUCHE - 24) } : undefined,
      children: morceaux,
    });
  };

export const blockMappingGardeEmblemeDocx: DocsExporterDocx['mappings']['blockMapping']['gardeEmbleme'] =
  async (block, exporter) => {
    const image =
      (await logoPng(
        block.props.logo,
        (url) => exporter.resolveFile(url),
        EMBLEME.largeur * 4,
      )) ?? (await convertSvgToPng(DRAPEAU_SVG, EMBLEME.largeur * 4));
    // Pixels à 96 ppp ; la hauteur suit les proportions de l'image.
    const largeur = Math.round((EMBLEME.largeur * 4) / 3);
    return [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: twips(EMBLEME.avant), after: 0 },
        children: [
          new ImageRun({
            type: 'png',
            data: octets(image.png),
            transformation: {
              width: largeur,
              height: Math.round((largeur * image.height) / image.width),
            },
          }),
        ],
      }),
      filetDocx(EMBLEME.filetAvant - 8),
    ];
  };

export const inlineMappingTitreDocumentDocx: DocsExporterDocx['mappings']['inlineContentMapping']['titreDocument'] =
  () => new TextRun(titreDuDocument());

// --- ODT --------------------------------------------------------------------

type ExporteurODT = {
  registerStyle: (fabrique: (nom: string) => React.ReactNode) => string;
};

const e = React.createElement;

/**
 * Style de paragraphe ODT d'une zone : alignement, écart avant et mise en
 * forme du texte (le gras, l'italique… du texte s'y ajoutent).
 */
const styleZoneODT = (exporter: unknown, zone: Zone) => {
  const s = ZONE_STYLE[zone];
  const cadre = zone === 'cadre';
  return (exporter as ExporteurODT).registerStyle((nom) =>
    e(
      'style:style',
      { 'style:name': nom, 'style:family': 'paragraph' },
      e('style:paragraph-properties', {
        'fo:text-align': zone === 'date' ? 'start' : 'center',
        'fo:margin-top': `${cadre ? CADRE.filetApres : s.avant}pt`,
        'fo:margin-bottom': '0pt',
        ...(zone === 'date' ? { 'fo:margin-left': `${DATE_GAUCHE}pt` } : {}),
        ...(cadre
          ? {
              'fo:border': '2.4pt double #161616',
              'style:border-line-width': '0.04cm 0.04cm 0.04cm',
              'fo:padding': '0.6cm',
              'fo:line-height': '150%',
            }
          : {}),
      }),
      e('style:text-properties', {
        'fo:font-size': `${s.taille}pt`,
        ...(s.gras ? { 'fo:font-weight': 'bold' } : {}),
        ...(s.italique ? { 'fo:font-style': 'italic' } : {}),
        ...(s.majuscules ? { 'fo:text-transform': 'uppercase' } : {}),
        ...(s.couleur ? { 'fo:color': s.couleur } : {}),
        ...(zone === 'date'
          ? {
              'style:text-underline-style': 'solid',
              'style:text-underline-width': 'auto',
              'style:text-underline-color': 'font-color',
            }
          : {}),
      }),
    ),
  );
};

/** Filet tricolore ODT : trois traits colorés centrés. */
const filetODT = (exporter: unknown, avant: number) => {
  const paragraphe = (exporter as ExporteurODT).registerStyle((nom) =>
    e(
      'style:style',
      { 'style:name': nom, 'style:family': 'paragraph' },
      e('style:paragraph-properties', {
        'fo:text-align': 'center',
        'fo:margin-top': `${avant}pt`,
        'fo:margin-bottom': '0pt',
      }),
      e('style:text-properties', { 'fo:font-size': '9pt' }),
    ),
  );
  const morceaux = [COULEURS.vert, COULEURS.or, COULEURS.rouge].map(
    (couleur, index) =>
      e(
        'text:span',
        {
          key: index,
          'text:style-name': (exporter as ExporteurODT).registerStyle((nom) =>
            e(
              'style:style',
              { 'style:name': nom, 'style:family': 'text' },
              e('style:text-properties', { 'fo:color': couleur }),
            ),
          ),
        },
        '━━',
      ),
  );
  return e('text:p', { 'text:style-name': paragraphe }, ...morceaux);
};

export const blockMappingGardeTexteODT: DocsExporterODT['mappings']['blockMapping']['gardeTexte'] =
  (block, exporter) => {
    const zone = block.props.zone;
    if (!block.content.length) {
      return null;
    }
    const texte = e(
      'text:p',
      { 'text:style-name': styleZoneODT(exporter, zone) },
      ...exporter.transformInlineContent(block.content),
    );
    return zone === 'cadre'
      ? [filetODT(exporter, ZONE_STYLE.cadre.avant), texte]
      : texte;
  };

export const blockMappingGardeEmblemeODT: DocsExporterODT['mappings']['blockMapping']['gardeEmbleme'] =
  async (block, exporter) => {
    const image =
      (await logoPng(
        block.props.logo,
        (url) => exporter.resolveFile(url),
        EMBLEME.largeur * 4,
      )) ?? (await convertSvgToPng(DRAPEAU_SVG, EMBLEME.largeur * 4));
    const largeur = EMBLEME.largeur;
    const hauteur = (largeur * image.height) / image.width;
    const paragraphe = odtRegisterParagraphStyleForBlock(
      exporter,
      { textAlignment: 'center' },
      { paddingCm: 0 },
    );
    return [
      e(
        'text:p',
        { 'text:style-name': paragraphe },
        e(
          'draw:frame',
          {
            'draw:name': 'EmblemePageDeGarde',
            'text:anchor-type': 'as-char',
            'svg:width': `${largeur}pt`,
            'svg:height': `${Number(hauteur.toFixed(2))}pt`,
          },
          e(
            'draw:image',
            { xlinkType: 'simple', xlinkShow: 'embed', xlinkActuate: 'onLoad' },
            e(
              'office:binary-data',
              {},
              image.png.slice(image.png.indexOf(',') + 1),
            ),
          ),
        ),
      ),
      filetODT(exporter, EMBLEME.filetAvant),
    ];
  };

export const inlineMappingTitreDocumentODT: DocsExporterODT['mappings']['inlineContentMapping']['titreDocument'] =
  () => titreDuDocument();

// --- Regroupement pour les correspondances d'export de Docs ------------------

export const exportPageDeGardePDF = {
  blocs: {
    gardeTexte: blockMappingGardeTextePDF,
    gardeEmbleme: blockMappingGardeEmblemePDF,
  },
  inlines: { titreDocument: inlineMappingTitreDocumentPDF },
};
export const exportPageDeGardeDocx = {
  blocs: {
    gardeTexte: blockMappingGardeTexteDocx,
    gardeEmbleme: blockMappingGardeEmblemeDocx,
  },
  inlines: { titreDocument: inlineMappingTitreDocumentDocx },
};
export const exportPageDeGardeODT = {
  blocs: {
    gardeTexte: blockMappingGardeTexteODT,
    gardeEmbleme: blockMappingGardeEmblemeODT,
  },
  inlines: { titreDocument: inlineMappingTitreDocumentODT },
};
