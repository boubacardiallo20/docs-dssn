/** Pieds de page numérotés des exports PDF, Word et ODT. */
import {
  AlignmentType,
  Footer,
  type IContext,
  type ISectionOptions,
  type IXmlableObject,
  PageNumber,
  Paragraph,
  SectionProperties,
  SectionType,
  TextRun,
} from 'docx';
import JSZip from 'jszip';

import { type ReperesNumerotation, numerotationDe } from './preparer';

const TAILLE = 9;
const GRIS = '666666';

const reperes = (bloc: { props: unknown }) => bloc.props as ReperesNumerotation;

// --- PDF ------------------------------------------------------------------------

/**
 * Pied de page Typst. La page de garde porte le numéro 0, qui ne s'affiche
 * pas ; le total est le numéro de la dernière page.
 */
export const optionsPDF = (document: readonly unknown[]) =>
  numerotationDe(document)
    ? {
        footer: `#context { let n = counter(page).get().first(); if n > 0 { align(center, text(size: ${TAILLE}pt, fill: rgb("#${GRIS}"))[#n / #counter(page).final().first()]) } }`,
      }
    : {};

/** Remet le compteur de pages à zéro sur la page de garde. */
export const avecDebutPDF =
  <B extends { props: unknown }, S extends unknown[]>(
    convertir: (bloc: B, ...suite: S) => string | Promise<string>,
  ) =>
  async (bloc: B, ...suite: S) =>
    `${reperes(bloc).debutNumerotation ? '#counter(page).update(0)\n' : ''}${await convertir(bloc, ...suite)}`;

// --- Word -------------------------------------------------------------------------

/** Section Word du document : pied de page, numérotée à partir de 1. */
export const sectionWord = (
  document: readonly unknown[],
): Omit<ISectionOptions, 'children'> =>
  numerotationDe(document)
    ? {
        properties: {
          type: SectionType.NEXT_PAGE,
          page: { pageNumbers: { start: 1 } },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    size: TAILLE * 2,
                    color: GRIS,
                    children: [
                      PageNumber.CURRENT,
                      ' / ',
                      // La section de la page de garde n'est pas comptée.
                      numerotationDe(document)?.garde
                        ? PageNumber.TOTAL_PAGES_IN_SECTION
                        : PageNumber.TOTAL_PAGES,
                    ],
                  }),
                ],
              }),
            ],
          }),
        },
      }
    : {};

/** Paragraphe vide qui ferme une section Word (ici celle de la page de garde). */
class FinDeSection extends Paragraph {
  private readonly section = new SectionProperties({});

  public override prepForXml(contexte: IContext): IXmlableObject | undefined {
    const section = this.section.prepForXml(contexte);
    return { 'w:p': [{ 'w:pPr': [section] }] };
  }
}

export const avecFinWord =
  <B extends { props: unknown }, S extends unknown[]>(
    convertir: (bloc: B, ...suite: S) => unknown,
  ) =>
  async (bloc: B, ...suite: S) => {
    const elements = await convertir(bloc, ...suite);
    return (
      reperes(bloc).finDeSection
        ? [elements, new FinDeSection({})].flat()
        : elements
    ) as Paragraph[];
  };

// --- ODT --------------------------------------------------------------------------

const NS_STYLE = 'urn:oasis:names:tc:opendocument:xmlns:style:1.0';
const NS_TEXTE = 'urn:oasis:names:tc:opendocument:xmlns:text:1.0';
const NS_BUREAU = 'urn:oasis:names:tc:opendocument:xmlns:office:1.0';
/** Signet posé dans le dernier paragraphe du document. */
const SIGNET_FIN = 'fin-du-document';
const NS_FO = 'urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0';

/** Rien si le XML est illisible : le navigateur en rend alors un morceau. */
const lire = (xml: string) => {
  const document = new DOMParser().parseFromString(xml, 'application/xml');
  return document.getElementsByTagName('parsererror').length
    ? undefined
    : document;
};
const ecrire = (document: Document) =>
  new XMLSerializer().serializeToString(document);

/**
 * Pied de page dans styles.xml : l'exporteur ODT de BlockNote le met dans
 * content.xml, où LibreOffice ne le lit pas. La page de garde a son propre
 * modèle de page, sans pied, suivi du modèle numéroté.
 */
export const piedODT = (xml: string, garde: boolean) => {
  const styles = lire(xml);
  if (!styles) {
    return xml;
  }
  const creer = (nom: string, attributs: Record<string, string> = {}) => {
    const element = styles.createElementNS(
      nom.startsWith('text:') ? NS_TEXTE : NS_STYLE,
      nom,
    );
    for (const [cle, valeur] of Object.entries(attributs)) {
      const espace = cle.startsWith('fo:')
        ? NS_FO
        : cle.startsWith('text:')
          ? NS_TEXTE
          : NS_STYLE;
      element.setAttributeNS(espace, cle, valeur);
    }
    return element;
  };
  const modele = Array.from(
    styles.getElementsByTagNameNS(NS_STYLE, 'master-page'),
  ).find((m) => m.getAttributeNS(NS_STYLE, 'name') === 'Standard');
  const automatiques = styles.getElementsByTagNameNS(
    NS_BUREAU,
    'automatic-styles',
  )[0];
  if (!modele || !automatiques) {
    return xml;
  }

  const style = creer('style:style', {
    'style:name': 'PiedNumerote',
    'style:family': 'paragraph',
  });
  style.append(
    creer('style:paragraph-properties', { 'fo:text-align': 'center' }),
    creer('style:text-properties', {
      'fo:font-size': `${TAILLE}pt`,
      'fo:color': `#${GRIS}`,
    }),
  );
  automatiques.append(style);

  if (garde) {
    const couverture = modele.cloneNode() as Element;
    couverture.setAttributeNS(NS_STYLE, 'style:name', 'Couverture');
    couverture.setAttributeNS(NS_STYLE, 'style:next-style-name', 'Standard');
    modele.before(couverture);
  }
  const pied = creer('style:footer');
  const ligne = creer('text:p', { 'text:style-name': 'PiedNumerote' });
  // Avec une page de garde, le total est le numéro de la dernière page : elle
  // n'est pas comptée.
  const total = garde
    ? creer('text:bookmark-ref', {
        'text:reference-format': 'page',
        'text:ref-name': SIGNET_FIN,
      })
    : creer('text:page-count');
  ligne.append(
    creer('text:page-number', { 'text:select-page': 'current' }),
    ' / ',
    total,
  );
  pied.append(ligne);
  modele.append(pied);
  return ecrire(styles);
};

/**
 * Donne au premier paragraphe le modèle « Couverture » et le numéro 0, et
 * pose dans le dernier le signet dont le pied de page tire le total.
 */
export const couvertureODT = (xml: string) => {
  const contenu = lire(xml);
  const corps = contenu?.getElementsByTagNameNS(NS_BUREAU, 'text')[0];
  const premier = corps?.getElementsByTagNameNS(NS_TEXTE, 'p')[0];
  const nom = premier?.getAttributeNS(NS_TEXTE, 'style-name');
  const style = Array.from(
    contenu?.getElementsByTagNameNS(NS_STYLE, 'style') ?? [],
  ).find((s) => s.getAttributeNS(NS_STYLE, 'name') === nom);
  if (!contenu || !premier || !style) {
    return xml;
  }
  const copie = style.cloneNode(true) as Element;
  copie.setAttributeNS(NS_STYLE, 'style:name', 'PremierDeCouverture');
  copie.setAttributeNS(NS_STYLE, 'style:master-page-name', 'Couverture');
  let mise = copie.getElementsByTagNameNS(NS_STYLE, 'paragraph-properties')[0];
  if (!mise) {
    mise = contenu.createElementNS(NS_STYLE, 'style:paragraph-properties');
    copie.prepend(mise);
  }
  mise.setAttributeNS(NS_STYLE, 'style:page-number', '0');
  style.after(copie);
  premier.setAttributeNS(NS_TEXTE, 'text:style-name', 'PremierDeCouverture');
  const dernier = Array.from(corps.getElementsByTagNameNS(NS_TEXTE, '*'))
    .filter(({ localName }) => localName === 'p' || localName === 'h')
    .pop();
  const signet = contenu.createElementNS(NS_TEXTE, 'text:bookmark');
  signet.setAttributeNS(NS_TEXTE, 'text:name', SIGNET_FIN);
  dernier?.append(signet);
  return ecrire(contenu);
};

/** Ajoute la numérotation à un fichier ODT exporté. */
export const numeroterODT = async (
  fichier: Blob,
  document: readonly unknown[],
) => {
  const numerotation = numerotationDe(document);
  if (!numerotation) {
    return fichier;
  }
  const zip = await JSZip.loadAsync(await fichier.arrayBuffer());
  const styles = await zip.file('styles.xml')?.async('string');
  const contenu = await zip.file('content.xml')?.async('string');
  if (!styles || !contenu) {
    return fichier;
  }
  // Si la page de garde ne peut pas être repérée, elle est numérotée comme les
  // autres : le pied de page ne doit pas renvoyer à un signet absent.
  const couvert = numerotation.garde ? couvertureODT(contenu) : contenu;
  const pied = piedODT(styles, couvert !== contenu);
  if (pied === styles) {
    return fichier;
  }
  zip.file('styles.xml', pied);
  zip.file('content.xml', couvert);
  // ODF demande un « mimetype » en tête et non compressé.
  zip.file('mimetype', 'application/vnd.oasis.opendocument.text', {
    compression: 'STORE',
  });
  return zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    mimeType: 'application/vnd.oasis.opendocument.text',
  });
};
