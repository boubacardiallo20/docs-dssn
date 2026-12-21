/**
 * Page de garde DSSN : blocs et entrées du menu « / ». Les exports sont dans
 * ./export, importés directement par les correspondances d'export de Docs.
 */
import { SommaireBlock } from '../sommaire/bloc';
import { getSommaireSlashMenuItems } from '../sommaire/menu';

import {
  GardeEmblemeBlock,
  GardeTexteBlock,
  TitreDocumentInline,
} from './blocs';
import { getPageDeGardeSlashMenuItems as getPageDeGardeItems } from './menu';

export * from './config';

/** Groupe « Modèles officiels » du menu « / » : page de garde, sommaire. */
export const getPageDeGardeSlashMenuItems = (editor: unknown) => [
  ...getPageDeGardeItems(editor),
  ...getSommaireSlashMenuItems(editor),
];

/** Blocs à ajouter au schéma de l'éditeur. */
export const blocsPageDeGarde = {
  gardeTexte: GardeTexteBlock(),
  gardeEmbleme: GardeEmblemeBlock(),
  sommaire: SommaireBlock(),
};

/** Éléments en ligne à ajouter au schéma de l'éditeur. */
export const inlinesPageDeGarde = {
  titreDocument: TitreDocumentInline,
};
