/**
 * Numérotation des pages dans les exports PDF, Word et ODT : « 2 / 12 » en bas
 * de page. Une page de garde placée en tête du document n'est ni numérotée ni
 * comptée : la page qui la suit porte le numéro 1.
 */
import { create } from 'zustand';

import { TYPE_EMBLEME, TYPE_ZONE } from '../page-garde/config';
import { preparerSommaire, texteDe } from '../sommaire/titres';

interface Numerotation {
  active: boolean;
  regler: (active: boolean) => void;
}

/** Choix fait dans la fenêtre d'export (voir CaseNumerotation). */
export const useNumerotation = create<Numerotation>((set) => ({
  active: false,
  regler: (active) => set({ active }),
}));

interface Bloc {
  type?: string;
  props?: object;
  content?: unknown;
  children?: unknown[];
}

const deLaGarde = (bloc?: Bloc) =>
  bloc?.type === TYPE_ZONE || bloc?.type === TYPE_EMBLEME;

/** Une zone vide ne s'imprime pas (voir page-garde/export.ts). */
const visible = (bloc: Bloc) =>
  bloc.type === TYPE_EMBLEME ||
  !!texteDe(bloc.content).trim() ||
  !!(bloc.props as { image?: string } | undefined)?.image ||
  !!bloc.children?.length;

/**
 * Nombre de blocs de la page de garde en tête du document ; 0 si elle n'y est
 * pas, si elle est entièrement vide, ou si aucun saut de page ne la sépare du
 * texte.
 */
export const tailleGarde = (blocs: readonly unknown[]) => {
  const liste = blocs as readonly Bloc[];
  let fin = 0;
  while (deLaGarde(liste[fin])) {
    fin++;
  }
  return liste[fin]?.type === 'pageBreak' && liste.slice(0, fin).some(visible)
    ? fin
    : 0;
};

/** Repères laissés aux exports de la page de garde (voir page-garde/export.ts). */
export interface ReperesNumerotation {
  /** Premier bloc : la page de garde porte le numéro 0 (PDF). */
  debutNumerotation?: boolean;
  /** Bloc sans contenu qui ferme la section de la page de garde (Word). */
  finDeSection?: boolean;
}

/**
 * Numérotation retenue pour chaque document préparé. Elle est fixée au clic
 * sur « Télécharger » : fermer la fenêtre pendant l'export n'y change rien.
 */
const retenues = new WeakMap<object, { garde: boolean }>();

/** Numérotation d'un document préparé, ou rien s'il n'est pas numéroté. */
export const numerotationDe = (document: readonly unknown[]) =>
  retenues.get(document);

/** Le document prêt pour l'export : sommaire rempli, page de garde repérée. */
export const preparerExport = async <T>(
  format: string,
  document: T[] | Promise<T[]>,
): Promise<T[]> => {
  const { active } = useNumerotation.getState(); // avant toute attente
  const blocs: unknown[] = preparerSommaire(await document);
  if (!active) {
    return blocs as T[];
  }
  const garde = tailleGarde(blocs);
  if (garde && format === 'pdf') {
    const premier = blocs[0] as Bloc;
    const reperes: ReperesNumerotation = { debutNumerotation: true };
    blocs[0] = { ...premier, props: { ...premier.props, ...reperes } };
  }
  if (garde && format === 'docx') {
    // Le changement de section remplace le saut de page. C'est un bloc à part,
    // pour passer après les blocs imbriqués sous la dernière zone.
    const reperes: ReperesNumerotation = { finDeSection: true };
    blocs[garde] = {
      ...(blocs[garde] as Bloc),
      type: TYPE_ZONE,
      props: reperes,
      content: [],
    };
  }
  retenues.set(blocs, { garde: garde > 0 });
  return blocs as T[];
};
