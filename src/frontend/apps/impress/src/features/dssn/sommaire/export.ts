/**
 * Exports du sommaire. Chaque format utilise sa propre table des matières, qui
 * connaît les numéros de page :
 * - PDF : `outline` de Typst ;
 * - Word : champ « Table des matières », que Word met à jour ;
 * - ODT : index avec un renvoi de page vers le signet de chaque titre.
 * Les titres viennent de `preparerSommaire` (ODT) ou du document exporté.
 */
import { strLit } from '@blocknote/xl-pdf-exporter';
import {
  type IContext,
  type IXmlableObject,
  Paragraph,
  TableOfContents,
  TextRun,
} from 'docx';
import { t } from 'i18next';
import React from 'react';

import type {
  DocsBlockMappingPDF,
  DocsExporterDocx,
  DocsExporterODT,
} from '@/docs/doc-export/types';

import { NIVEAU_MAX, type Titre } from './titres';

const e = React.createElement;
const TAILLE_TITRE = 18;
/** Largeur du texte dans les pages ODT de Docs, en points. */
const LARGEUR_ODT = 451;

const intitule = () => t('Summary of the document');

/** Titres ajoutés au bloc par `preparerSommaire`. */
const titresDuBloc = (bloc: { props: unknown }): Titre[] =>
  (bloc.props as { titres?: Titre[] }).titres ?? [];

// --- PDF ----------------------------------------------------------------------

export const blockMappingSommairePDF: DocsBlockMappingPDF<'sommaire'> = (
  bloc,
) =>
  titresDuBloc(bloc).length
    ? [
        `#text(size: ${TAILLE_TITRE}pt, weight: "bold")[#${strLit(intitule())}]`,
        '#v(10pt)',
        // Un titre laissé vide n'a pas de ligne dans le sommaire.
        '#show outline.entry: it => if it.element.body == [] { none } else { it }',
        '#show outline.entry.where(level: 1): set text(weight: "bold")',
        '#set outline.entry(fill: repeat(gap: 2pt)[.])',
        '#set par(spacing: 8pt)',
        `#outline(title: none, depth: ${NIVEAU_MAX}, indent: 16pt)`,
      ].join('\n')
    : '';

// --- Word ----------------------------------------------------------------------

/**
 * L'exporteur Word de BlockNote n'accepte que des paragraphes et des tableaux :
 * la table des matières se présente comme un paragraphe et s'écrit elle-même.
 */
class TableDesMatieres extends Paragraph {
  private readonly table = new TableOfContents(intitule(), {
    hyperlink: true,
    headingStyleRange: `1-${NIVEAU_MAX}`,
  });

  public override prepForXml(contexte: IContext): IXmlableObject | undefined {
    return this.table.prepForXml(contexte);
  }
}

export const blockMappingSommaireDocx: DocsExporterDocx['mappings']['blockMapping']['sommaire'] =
  (bloc) =>
    titresDuBloc(bloc).length
      ? [
          new Paragraph({
            spacing: { after: 200 },
            children: [
              new TextRun({
                text: intitule(),
                bold: true,
                size: TAILLE_TITRE * 2,
              }),
            ],
          }),
          new TableDesMatieres({}),
        ]
      : [];

// --- ODT ------------------------------------------------------------------------

type ExporteurODT = {
  registerStyle: (fabrique: (nom: string) => React.ReactNode) => string;
};

const signet = (id: string) => `titre-${id}`;

/** Un titre ODT avec le signet auquel le sommaire renvoie. */
export const avecSignet = (id: string, titre: unknown) =>
  React.isValidElement<{ children?: React.ReactNode }>(titre)
    ? React.cloneElement(
        titre,
        {},
        e('text:bookmark', { key: 'signet', 'text:name': signet(id) }),
        titre.props.children,
      )
    : titre;

export const blockMappingSommaireODT: DocsExporterODT['mappings']['blockMapping']['sommaire'] =
  (bloc, exporter) => {
    const titres = titresDuBloc(bloc);
    if (!titres.length) {
      return null;
    }
    const styles = (exporter as unknown as ExporteurODT).registerStyle.bind(
      exporter,
    );
    const styleTitre = styles((nom) =>
      e(
        'style:style',
        { 'style:name': nom, 'style:family': 'paragraph' },
        e('style:paragraph-properties', { 'fo:margin-bottom': '10pt' }),
        e('style:text-properties', {
          'fo:font-size': `${TAILLE_TITRE}pt`,
          'fo:font-weight': 'bold',
        }),
      ),
    );
    const styleNiveau = (niveau: number) =>
      styles((nom) =>
        e(
          'style:style',
          { 'style:name': nom, 'style:family': 'paragraph' },
          e(
            'style:paragraph-properties',
            {
              'fo:margin-left': `${(niveau - 1) * 16}pt`,
              'fo:margin-top': '3pt',
              'fo:margin-bottom': '3pt',
            },
            e(
              'style:tab-stops',
              {},
              e('style:tab-stop', {
                'style:position': `${LARGEUR_ODT - (niveau - 1) * 16}pt`,
                'style:type': 'right',
                'style:leader-style': 'dotted',
                'style:leader-text': '.',
              }),
            ),
          ),
          e('style:text-properties', {
            'fo:font-weight': niveau === 1 ? 'bold' : 'normal',
          }),
        ),
      );
    const niveaux = Array.from({ length: NIVEAU_MAX }, (_, i) =>
      styleNiveau(i + 1),
    );
    return [
      e(
        'text:p',
        { key: 'intitule', 'text:style-name': styleTitre },
        intitule(),
      ),
      ...titres.map(({ id, niveau, texte }) =>
        e(
          'text:p',
          { key: id, 'text:style-name': niveaux[niveau - 1] },
          e(
            'text:a',
            { xlinkType: 'simple', xlinkHref: `#${signet(id)}` },
            texte,
          ),
          e('text:tab'),
          e(
            'text:bookmark-ref',
            {
              'text:reference-format': 'page',
              'text:ref-name': signet(id),
            },
            // Remplacé par le numéro de page à l'ouverture.
            '',
          ),
        ),
      ),
    ];
  };
