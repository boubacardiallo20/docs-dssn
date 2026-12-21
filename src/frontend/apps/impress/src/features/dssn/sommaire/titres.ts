/**
 * Titres d'un document, pour le sommaire : ceux de niveau 1 à 3, comme le
 * panneau « Sommaire » de Docs (useHeadingStore), y compris dans les colonnes
 * et les blocs imbriqués. Les titres vides sont ignorés.
 */
import { titreDuDocument } from '../page-garde/titre';

export const TYPE_SOMMAIRE = 'sommaire';
export const NIVEAU_MAX = 3;

export interface Titre {
  id: string;
  niveau: number;
  texte: string;
}

interface Bloc {
  id?: string;
  type?: string;
  props?: unknown;
  content?: unknown;
  children?: unknown;
}

const estObjet = (valeur: unknown): valeur is Record<string, unknown> =>
  typeof valeur === 'object' && valeur !== null;
const chaine = (valeur: unknown) => (typeof valeur === 'string' ? valeur : '');

/**
 * Texte brut d'un contenu en ligne : liens, titre du document, nom des
 * personnes mentionnées et libellé des renvois compris.
 */
export const texteDe = (contenu: unknown): string =>
  Array.isArray(contenu)
    ? contenu
        .map((element: unknown) => {
          if (!estObjet(element)) {
            return '';
          }
          if (element.type === 'titreDocument') {
            return titreDuDocument();
          }
          const props = estObjet(element.props) ? element.props : {};
          if (element.type === 'userMentionInline') {
            return props.userId ? chaine(props.fullName) : '';
          }
          if (element.type === 'interlinkingLinkInline') {
            return props.docId && !props.disabled ? chaine(props.label) : '';
          }
          return chaine(element.text) || texteDe(element.content);
        })
        .join('')
    : '';

export const titresDe = (blocs: readonly unknown[]): Titre[] =>
  blocs.filter(estObjet).flatMap((bloc: Bloc) => {
    const enfants = Array.isArray(bloc.children) ? titresDe(bloc.children) : [];
    const niveau = Number(
      (bloc.props as { level?: unknown } | undefined)?.level,
    );
    const texte =
      bloc.type === 'heading'
        ? texteDe(bloc.content).replace(/\s+/g, ' ').trim()
        : '';
    return texte && niveau >= 1 && niveau <= NIVEAU_MAX
      ? [{ id: String(bloc.id ?? ''), niveau, texte }, ...enfants]
      : enfants;
  });

export interface Entree extends Titre {
  sous: Entree[];
}

/** Titres emboîtés : chacun sous le titre de niveau supérieur qui le précède. */
export const emboiter = (titres: Titre[]): Entree[] => {
  const racine: Entree[] = [];
  const pile: Entree[] = [];
  for (const titre of titres) {
    const entree = { ...titre, sous: [] };
    while (pile.length && pile[pile.length - 1].niveau >= titre.niveau) {
      pile.pop();
    }
    (pile.length ? pile[pile.length - 1].sous : racine).push(entree);
    pile.push(entree);
  }
  return racine;
};

const estSaut = (bloc: unknown) => estObjet(bloc) && bloc.type === 'pageBreak';

const contientSommaire = (blocs: readonly unknown[]): boolean =>
  blocs
    .filter(estObjet)
    .some(
      ({ type, children }) =>
        type === TYPE_SOMMAIRE ||
        (Array.isArray(children) && contientSommaire(children)),
    );

/** Titre vide, ou où il n'y a que des espaces. */
const estTitreBlanc = ({ type, content }: Record<string, unknown>) =>
  type === 'heading' &&
  Array.isArray(content) &&
  content.every((element) => estObjet(element) && element.type === 'text') &&
  !texteDe(content).trim();

/**
 * Prépare le document pour les exports PDF, Word et ODT : chaque sommaire
 * reçoit les titres du document (un bloc ne voit pas les autres pendant
 * l'export). Sans aucun titre, il est retiré avec le saut de page qui le suit,
 * pour ne pas laisser de page blanche ; ce saut est gardé si le sommaire
 * suivait un texte ou la page de garde sur la même page. Un titre vide
 * ou fait d'espaces devient un paragraphe vide : il aurait une ligne blanche
 * dans la table des matières, et le PDF ne serait plus déclaré accessible.
 */
export const preparerSommaire = <T>(blocs: T[]): T[] => {
  const titres = titresDe(blocs);
  if (!contientSommaire(blocs)) {
    return [...blocs];
  }
  const parcourir = (liste: unknown[]): unknown[] => {
    const resultat: unknown[] = [];
    for (let i = 0; i < liste.length; i++) {
      const bloc = liste[i];
      if (!estObjet(bloc)) {
        resultat.push(bloc);
      } else if (bloc.type === TYPE_SOMMAIRE) {
        if (titres.length) {
          resultat.push({
            ...bloc,
            props: { ...(estObjet(bloc.props) ? bloc.props : {}), titres },
          });
        } else {
          const precedent = resultat[resultat.length - 1];
          if (
            estSaut(liste[i + 1]) &&
            (!resultat.length || estSaut(precedent))
          ) {
            i++;
          }
        }
      } else {
        const copie = estTitreBlanc(bloc)
          ? { ...bloc, type: 'paragraph', content: [] }
          : bloc;
        resultat.push(
          Array.isArray(bloc.children) && bloc.children.length
            ? { ...copie, children: parcourir(bloc.children) }
            : copie,
        );
      }
    }
    return resultat;
  };
  return parcourir(blocs) as T[];
};
