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
import { odtDefaultSchemaMappings } from '@blocknote/xl-odt-exporter';
import { TypstExporter, strLit } from '@blocknote/xl-pdf-exporter';
import {
  AlignmentType,
  BorderStyle,
  ImageRun,
  Paragraph,
  type ParagraphChild,
  Tab,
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

import { avecDebutPDF, avecFinWord } from '../numerotation/export';
import {
  avecSignet,
  blockMappingSommaireDocx,
  blockMappingSommaireODT,
  blockMappingSommairePDF,
} from '../sommaire/export';

import {
  BANDE,
  CADRE,
  COULEURS,
  DATE_GAUCHE,
  DRAPEAU_SVG,
  EMBLEME,
  ETOILE,
  FILET,
  IMAGE_DATE,
  PAGE,
  TYPE_TITRE_DOCUMENT,
  ZONE_STYLE,
  Zone,
  emblemeValide,
  tailleImage,
  zoneValidee,
} from './config';
import { titreDuDocument } from './titre';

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
    const image = blob.type.includes('svg')
      ? await convertSvgToPng(await blob.text(), largeur)
      : await convertBlobToPng(blob, largeur);
    // Trop grande pour le navigateur, l'image convertie est vide (« data:, »).
    return image?.png.startsWith('data:image/png;base64,') &&
      image.width > 0 &&
      image.height > 0
      ? image
      : undefined;
  } catch {
    return undefined;
  }
};

/** Largeur du texte dans les pages Word et ODT de Docs, en points. */
const LARGEUR_BUREAUTIQUE = 451;
/** Part de la largeur du texte prise par le cadre (Word, ODT). */
const partCadre = (largeur: number) =>
  (largeur || CADRE.largeur) / CADRE.largeur;

/** Image à gauche de la date : PNG et taille en points. */
const imageDate = async (
  { image: url, largeurImage }: { image: string; largeurImage: number },
  resoudre: (url: string) => Promise<Blob>,
) => {
  // Trois pixels par point : net à l'impression, même agrandie.
  const image = await logoPng(url, resoudre, IMAGE_DATE.largeurMax * 3);
  return image
    ? {
        png: image.png,
        ...tailleImage(IMAGE_DATE, image.width, image.height, largeurImage),
      }
    : undefined;
};

/** Drapeau ou logo pour Word et ODT : PNG et taille en points. */
const imageEmbleme = async (
  { logo, largeurLogo }: { logo: string; largeurLogo: number },
  resoudre: (url: string) => Promise<Blob>,
) => {
  const pixels = EMBLEME.largeurMax * 3;
  const image =
    (await logoPng(logo, resoudre, pixels)) ??
    (await convertSvgToPng(DRAPEAU_SVG, pixels));
  return {
    png: image.png,
    ...tailleImage(EMBLEME, image.width, image.height, largeurLogo),
  };
};

/** Filet tricolore pour Word et ODT : PNG et taille en points. */
const imageFilet = async (largeurFilet: number) => {
  const largeur = Math.min(largeurFilet || FILET.largeur, LARGEUR_BUREAUTIQUE);
  const tiers = largeur / 3;
  const bandes = [COULEURS.vert, COULEURS.or, COULEURS.rouge]
    .map(
      (couleur, i) =>
        `<rect x="${i * tiers}" width="${tiers}" height="${FILET.epaisseur}" fill="${couleur}"/>`,
    )
    .join('');
  const { png } = await convertSvgToPng(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${largeur} ${FILET.epaisseur}">${bandes}</svg>`,
    largeur * 3,
  );
  return { png, largeur, hauteur: FILET.epaisseur };
};

// --- PDF (Typst) ------------------------------------------------------------

/** Drapeau dessiné en Typst (trois bandes et l'étoile), sans image. */
export const drapeauTypst = (largeur = EMBLEME.largeur) => {
  const hauteur = (largeur * 2) / 3;
  const echelle = largeur / 90;
  const bande = largeur / 3;
  const rect = (x: number, couleur: string) =>
    `place(dx: ${pt(x)}, rect(width: ${pt(bande)}, height: ${pt(hauteur)}, fill: ${rgb(couleur)}, stroke: none))`;
  const points = ETOILE.map(
    ([x, y]) => `(${pt(x * echelle)}, ${pt(y * echelle)})`,
  ).join(', ');
  return `pdf.artifact(box(width: ${pt(largeur)}, height: ${pt(hauteur)}, { ${rect(0, COULEURS.vert)}; ${rect(bande, COULEURS.or)}; ${rect(2 * bande, COULEURS.rouge)}; place(polygon(fill: ${rgb(COULEURS.vert)}, stroke: none, ${points})) }))`;
};

const tricolore = (largeur: number, hauteur: number) => {
  const tiers = largeur / 3;
  const morceau = (couleur: string) =>
    `rect(width: ${pt(tiers)}, height: ${pt(hauteur)}, fill: ${rgb(couleur)}, stroke: none)`;
  // Décor : ignoré des lecteurs d'écran (PDF/UA), comme les images de Docs.
  return `pdf.artifact(stack(dir: ltr, ${morceau(COULEURS.vert)}, ${morceau(COULEURS.or)}, ${morceau(COULEURS.rouge)}))`;
};

/**
 * Code Typst d'une zone, à partir de son contenu déjà converti en Typst.
 * Fonction pure, testée dans __tests__.
 */
export const zoneTypst = (
  zone: Zone,
  contenu: string,
  image = '',
  hauteurImage = 0,
  largeurFilet = 0,
  largeurCadre = 0,
) => {
  if (!contenu.trim() && !image) {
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
    const cadre = `rect(width: ${pt(largeurCadre || CADRE.largeur)}, stroke: 1.2pt, inset: 3pt, rect(width: 100%, stroke: 1.2pt, inset: (x: 14pt, y: 18pt), align(center, ${texte})))`;
    return `${ecart(s.avant)}#block(width: 100%, align(center, stack(dir: ttb, ${tricolore(largeurFilet || FILET.largeur, FILET.epaisseur)}, v(${pt(CADRE.filetApres)}), ${cadre})))`;
  }
  if (zone === 'date') {
    // L'image monte dans le blanc au-dessus de la date, qui garde sa place ;
    // plus haute que ce blanc, elle fait descendre la date.
    const avant = s.avant + Math.max(0, hauteurImage - IMAGE_DATE.blanc);
    const gauche = image ? `place(bottom + left, ${image}); ` : '';
    return `${ecart(avant)}#block(width: 100%, { ${gauche}pad(left: ${pt(DATE_GAUCHE)}, ${texte}) })`;
  }
  return `${ecart(s.avant)}#block(width: 100%, align(center, ${texte}))`;
};

/** Code Typst du drapeau (ou du logo), du filet et de la bande de pied. */
export const emblemeTypst = (logo = '', largeurFilet = 0) => {
  // La bande de pied est placée par rapport à la page : `place` se repère sur
  // le bloc qui l'entoure, dont on retranche la position dans la page.
  const bande = `#context { let p = here().position(); place(top + left, dx: -p.x, dy: ${pt(PAGE.hauteur - BANDE.hauteur)} - p.y, ${tricolore(PAGE.largeur, BANDE.hauteur)}) }`;
  return `${bande}\n${ecart(EMBLEME.avant)}#block(width: 100%, align(center, stack(dir: ttb, ${logo || drapeauTypst()}, v(${pt(EMBLEME.filetAvant)}), ${tricolore(largeurFilet || FILET.largeur, FILET.epaisseur)})))`;
};

export const blockMappingGardeTextePDF: DocsBlockMappingPDF<
  'gardeTexte'
> = async (block, exporter) => {
  const props = zoneValidee(block.props);
  const { zone, image: url } = props;
  const contenu = exporter.transformInlineContent(block.content).join('');
  const image = await imageDate(props, (adresse) =>
    exporter.resolveFile(adresse),
  );
  if (!image) {
    const { largeurFilet, largeurCadre } = props;
    return zoneTypst(zone, contenu, '', 0, largeurFilet, largeurCadre);
  }
  const chemin = (
    exporter as unknown as TypstExporter<never, never, never>
  ).registerImageBytes(`${url}|garde-date`, octets(image.png));
  return zoneTypst(
    zone,
    contenu,
    `pdf.artifact(image(${strLit(chemin)}, width: ${pt(image.largeur)}, height: ${pt(image.hauteur)}))`,
    image.hauteur,
  );
};

export const blockMappingGardeEmblemePDF: DocsBlockMappingPDF<
  'gardeEmbleme'
> = async (block, exporter) => {
  const { logo, largeurLogo, largeurFilet } = emblemeValide(block.props);
  const png = await logoPng(
    logo,
    (url) => exporter.resolveFile(url),
    EMBLEME.largeurMax * 3,
  );
  if (!png) {
    const { largeur } = tailleImage(EMBLEME, 3, 2, largeurLogo);
    return emblemeTypst(drapeauTypst(largeur), largeurFilet);
  }
  const chemin = (
    exporter as unknown as TypstExporter<never, never, never>
  ).registerImageBytes(`${logo}|garde`, octets(png.png));
  // Taille automatique : le logo tient dans la place du drapeau.
  const { largeur, hauteur } = largeurLogo
    ? tailleImage(EMBLEME, png.width, png.height, largeurLogo)
    : EMBLEME;
  return emblemeTypst(
    `box(width: ${pt(largeur)}, height: ${pt(hauteur)}, image(${strLit(chemin)}, width: 100%, height: 100%, fit: "contain", alt: "Logo"))`,
    largeurFilet,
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

const filetDocx = async (avant: number, largeurFilet: number) => {
  const filet = await imageFilet(largeurFilet);
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: twips(avant), after: 0 },
    children: [
      new ImageRun({
        type: 'png',
        data: octets(filet.png),
        transformation: {
          width: Math.round((filet.largeur * 4) / 3),
          height: Math.round((filet.hauteur * 4) / 3),
        },
      }),
    ],
  });
};

export const blockMappingGardeTexteDocx: DocsExporterDocx['mappings']['blockMapping']['gardeTexte'] =
  async (block, exporter) => {
    const props = zoneValidee(block.props);
    const zone = props.zone;
    const image = await imageDate(props, (url) => exporter.resolveFile(url));
    if (!block.content.length && !image) {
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
        await filetDocx(s.avant, props.largeurFilet),
        new Paragraph({ spacing: { before: twips(CADRE.filetApres - 12) } }),
        new Table({
          alignment: AlignmentType.CENTER,
          width: {
            size: Math.round(partCadre(props.largeurCadre) * 100),
            type: WidthType.PERCENTAGE,
          },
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
        before: twips(
          zone === 'date' && !image
            ? s.avant * 0.8
            : Math.max(s.avant - (image?.hauteur ?? 0), Math.min(s.avant, 16)),
        ),
        after: 0,
      },
      // Avec une image, la première ligne part de la marge : l'image, une
      // tabulation, puis la date à sa place.
      indent:
        zone === 'date'
          ? {
              left: twips(DATE_GAUCHE - 24),
              hanging: image ? twips(DATE_GAUCHE - 24) : undefined,
            }
          : undefined,
      children: image
        ? [
            new ImageRun({
              type: 'png',
              data: octets(image.png),
              transformation: {
                width: Math.round((image.largeur * 4) / 3),
                height: Math.round((image.hauteur * 4) / 3),
              },
            }),
            new TextRun({ children: [new Tab()] }),
            ...morceaux,
          ]
        : morceaux,
    });
  };

export const blockMappingGardeEmblemeDocx: DocsExporterDocx['mappings']['blockMapping']['gardeEmbleme'] =
  async (block, exporter) => {
    const props = emblemeValide(block.props);
    const image = await imageEmbleme(props, (url) => exporter.resolveFile(url));
    return [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: twips(EMBLEME.avant), after: 0 },
        children: [
          new ImageRun({
            type: 'png',
            data: octets(image.png),
            transformation: {
              // Pixels à 96 ppp
              width: Math.round((image.largeur * 4) / 3),
              height: Math.round((image.hauteur * 4) / 3),
            },
          }),
        ],
      }),
      await filetDocx(EMBLEME.filetAvant - 8, props.largeurFilet),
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
const styleZoneODT = (
  exporter: unknown,
  zone: Zone,
  hauteurImage = 0,
  largeurCadre = 0,
) => {
  const retraitCadre =
    (LARGEUR_BUREAUTIQUE * (1 - partCadre(largeurCadre))) / 2;
  const s = ZONE_STYLE[zone];
  const cadre = zone === 'cadre';
  return (exporter as ExporteurODT).registerStyle((nom) =>
    e(
      'style:style',
      { 'style:name': nom, 'style:family': 'paragraph' },
      e('style:paragraph-properties', {
        'fo:text-align': zone === 'date' ? 'start' : 'center',
        'fo:margin-top': `${cadre ? CADRE.filetApres : Math.max(s.avant - hauteurImage, Math.min(s.avant, 16))}pt`,
        'fo:margin-bottom': '0pt',
        ...(zone === 'date' ? { 'fo:margin-left': `${DATE_GAUCHE}pt` } : {}),
        // La première ligne part de la marge : image, tabulation, date.
        ...(hauteurImage ? { 'fo:text-indent': `${-DATE_GAUCHE}pt` } : {}),
        ...(cadre
          ? {
              'fo:border': '2.4pt double #161616',
              'style:border-line-width': '0.04cm 0.04cm 0.04cm',
              'fo:padding': '0.6cm',
              'fo:margin-left': `${retraitCadre.toFixed(2)}pt`,
              'fo:margin-right': `${retraitCadre.toFixed(2)}pt`,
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

/** Image ODT dans le fil du texte (taille en points). */
const imageODT = (nom: string, png: string, largeur: number, hauteur: number) =>
  e(
    'draw:frame',
    {
      key: nom,
      'draw:name': nom,
      'text:anchor-type': 'as-char',
      'svg:width': `${Number(largeur.toFixed(2))}pt`,
      'svg:height': `${Number(hauteur.toFixed(2))}pt`,
    },
    e(
      'draw:image',
      { xlinkType: 'simple', xlinkShow: 'embed', xlinkActuate: 'onLoad' },
      e('office:binary-data', {}, png.slice(png.indexOf(',') + 1)),
    ),
  );

/** Filet tricolore ODT, centré. */
const filetODT = async (
  exporter: unknown,
  avant: number,
  largeurFilet: number,
) => {
  const filet = await imageFilet(largeurFilet);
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
  return e(
    'text:p',
    { 'text:style-name': paragraphe },
    imageODT('FiletPageDeGarde', filet.png, filet.largeur, filet.hauteur),
  );
};

export const blockMappingGardeTexteODT: DocsExporterODT['mappings']['blockMapping']['gardeTexte'] =
  async (block, exporter) => {
    const props = zoneValidee(block.props);
    const zone = props.zone;
    const image = await imageDate(props, (url) => exporter.resolveFile(url));
    if (!block.content.length && !image) {
      return null;
    }
    const texte = e(
      'text:p',
      {
        'text:style-name': styleZoneODT(
          exporter,
          zone,
          image?.hauteur,
          props.largeurCadre,
        ),
      },
      ...(image
        ? [
            imageODT(
              'ImagePageDeGarde',
              image.png,
              image.largeur,
              image.hauteur,
            ),
            // La tabulation n'est pas soulignée comme la date.
            e(
              'text:span',
              {
                key: 'tabulation',
                'text:style-name': (
                  exporter as unknown as ExporteurODT
                ).registerStyle((nom) =>
                  e(
                    'style:style',
                    { 'style:name': nom, 'style:family': 'text' },
                    e('style:text-properties', {
                      'style:text-underline-style': 'none',
                    }),
                  ),
                ),
              },
              e('text:tab'),
            ),
          ]
        : []),
      ...exporter.transformInlineContent(block.content),
    );
    return zone === 'cadre'
      ? [
          await filetODT(exporter, ZONE_STYLE.cadre.avant, props.largeurFilet),
          texte,
        ]
      : texte;
  };

export const blockMappingGardeEmblemeODT: DocsExporterODT['mappings']['blockMapping']['gardeEmbleme'] =
  async (block, exporter) => {
    const props = emblemeValide(block.props);
    const image = await imageEmbleme(props, (url) => exporter.resolveFile(url));
    const paragraphe = odtRegisterParagraphStyleForBlock(
      exporter,
      { textAlignment: 'center' },
      { paddingCm: 0 },
    );
    return [
      e(
        'text:p',
        { 'text:style-name': paragraphe },
        imageODT('EmblemePageDeGarde', image.png, image.largeur, image.hauteur),
      ),
      await filetODT(exporter, EMBLEME.filetAvant, props.largeurFilet),
    ];
  };

export const inlineMappingTitreDocumentODT: DocsExporterODT['mappings']['inlineContentMapping']['titreDocument'] =
  () => titreDuDocument();

/** Titres ODT de BlockNote, avec le signet dont le sommaire a besoin. */
const blockMappingTitreODT: DocsExporterODT['mappings']['blockMapping']['heading'] =
  async (block, ...suite) =>
    avecSignet(
      block.id,
      await (
        odtDefaultSchemaMappings.blockMapping.heading as (
          ...args: unknown[]
        ) => unknown
      )(block, ...suite),
    ) as React.ReactNode;

// --- Regroupement pour les correspondances d'export de Docs ------------------

export const exportPageDeGardePDF = {
  blocs: {
    gardeTexte: avecDebutPDF(blockMappingGardeTextePDF),
    gardeEmbleme: avecDebutPDF(blockMappingGardeEmblemePDF),
    sommaire: blockMappingSommairePDF,
  },
  inlines: { titreDocument: inlineMappingTitreDocumentPDF },
};
export const exportPageDeGardeDocx = {
  blocs: {
    gardeTexte: avecFinWord(blockMappingGardeTexteDocx),
    gardeEmbleme: avecFinWord(blockMappingGardeEmblemeDocx),
    sommaire: blockMappingSommaireDocx,
  },
  inlines: { titreDocument: inlineMappingTitreDocumentDocx },
};
export const exportPageDeGardeODT = {
  blocs: {
    gardeTexte: blockMappingGardeTexteODT,
    gardeEmbleme: blockMappingGardeEmblemeODT,
    sommaire: blockMappingSommaireODT,
    heading: blockMappingTitreODT,
  },
  inlines: { titreDocument: inlineMappingTitreDocumentODT },
};
