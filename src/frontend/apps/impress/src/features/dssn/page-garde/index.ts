/**
 * Page de garde DSSN : blocs et entrées du menu « / ». Les exports sont dans
 * ./export, importés directement par les correspondances d'export de Docs.
 */
import {
  GardeEmblemeBlock,
  GardeTexteBlock,
  TitreDocumentInline,
} from './blocs';

export * from './config';
export { getPageDeGardeSlashMenuItems } from './menu';

/** Blocs à ajouter au schéma de l'éditeur. */
export const blocsPageDeGarde = {
  gardeTexte: GardeTexteBlock(),
  gardeEmbleme: GardeEmblemeBlock(),
};

/** Éléments en ligne à ajouter au schéma de l'éditeur. */
export const inlinesPageDeGarde = {
  titreDocument: TitreDocumentInline,
};
