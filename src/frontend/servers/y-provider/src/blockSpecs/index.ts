import {
  BlockNoteSchema,
  defaultBlockSpecs,
  defaultInlineContentSpecs,
  withPageBreak,
} from '@blocknote/core';

import { CalloutBlock } from './Callout';
import { DocChildrenBlock } from './DocChildren';
import { InterlinkingLinkInline } from './InterlinkingLinkInline';
import {
  GardeEmblemeBlock,
  GardeTexteBlock,
  SommaireBlock,
  TitreDocumentInline,
} from './PageDeGarde'; // DSSN : page de garde
import { PdfBlock } from './Pdf';
import { UploadLoaderBlock } from './UploadLoader';

// Must stay in sync with the frontend schema (BlockNoteEditor.tsx) so Yjs
// documents authored client-side round-trip without dropping nodes.
export const docsBlockNoteSchema = withPageBreak(
  BlockNoteSchema.create({
    blockSpecs: {
      ...defaultBlockSpecs,
      callout: CalloutBlock(),
      docChildren: DocChildrenBlock(),
      pdf: PdfBlock(),
      uploadLoader: UploadLoaderBlock(),
      gardeTexte: GardeTexteBlock(), // DSSN
      gardeEmbleme: GardeEmblemeBlock(), // DSSN
      sommaire: SommaireBlock(), // DSSN
    },
    inlineContentSpecs: {
      ...defaultInlineContentSpecs,
      interlinkingLinkInline: InterlinkingLinkInline,
      titreDocument: TitreDocumentInline, // DSSN
    },
  }),
);

export type DocsBlockSchema = typeof docsBlockNoteSchema.blockSchema;
export type DocsInlineContentSchema =
  typeof docsBlockNoteSchema.inlineContentSchema;
export type DocsStyleSchema = typeof docsBlockNoteSchema.styleSchema;
