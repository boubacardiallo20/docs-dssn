/**
 * Bloc « sommaire » : la liste des titres du document, tenue à jour. Il
 * n'enregistre rien dans le document (comme la liste des sous-documents de
 * Docs, DocChildrenBlock) : deux auteurs ne peuvent pas le désynchroniser.
 */
import { createReactBlockSpec } from '@blocknote/react';
import i18next, { t } from 'i18next';
import isEqual from 'lodash/isEqual';
import { type MouseEvent, useEffect, useRef, useState } from 'react';

import { scrollBlockIntoView } from '@/docs/doc-editor/hook/useScrollToBlockAnchor';
import { useEditorStore } from '@/docs/doc-editor/stores/useEditorStore';

import { ajouterTraductionsPageDeGarde } from '../page-garde/i18n';

import {
  type Entree,
  TYPE_SOMMAIRE,
  type Titre,
  emboiter,
  titresDe,
} from './titres';

const DELAI = 300;

interface Editeur {
  document: readonly unknown[];
  isEditable: boolean;
  onChange: (rappel: () => void) => (() => void) | undefined;
}

/** Titres de l'éditeur, suivis pendant la frappe. */
const useTitres = (editeur: Editeur) => {
  const [titres, setTitres] = useState<Titre[]>(() =>
    titresDe(editeur.document),
  );
  useEffect(() => {
    let minuterie: ReturnType<typeof setTimeout>;
    const relire = () => {
      const nouveaux = titresDe(editeur.document);
      setTitres((actuels) => (isEqual(actuels, nouveaux) ? actuels : nouveaux));
    };
    relire();
    const arreter = editeur.onChange(() => {
      clearTimeout(minuterie);
      minuterie = setTimeout(relire, DELAI);
    });
    return () => {
      clearTimeout(minuterie);
      arreter?.();
    };
  }, [editeur]);
  return titres;
};

const Liste = ({
  entrees,
  surClic,
  premier = true,
}: {
  entrees: Entree[];
  surClic?: (ev: MouseEvent, id: string) => void;
  premier?: boolean;
}) => (
  <ul
    style={{
      listStyle: 'none',
      margin: 0,
      padding: premier ? 0 : '0 0 0 1.5em',
    }}
  >
    {entrees.map(({ id, texte, sous }) => (
      <li key={id} style={{ margin: 0 }}>
        <a
          href={`#${id}`}
          onClick={surClic && ((ev) => surClic(ev, id))}
          style={{
            display: 'block',
            padding: '3px 0',
            color: 'inherit',
            textDecoration: 'none',
            fontWeight: premier ? 600 : 400,
            overflowWrap: 'anywhere',
          }}
        >
          {texte}
        </a>
        {sous.length > 0 && (
          <Liste entrees={sous} surClic={surClic} premier={false} />
        )}
      </li>
    ))}
  </ul>
);

const Sommaire = ({ editeur }: { editeur: Editeur }) => {
  ajouterTraductionsPageDeGarde(i18next);
  const propres = useTitres(editeur);
  // En présentation, chaque diapositive a son propre éditeur, sans les titres
  // du document : on prend ceux de l'éditeur principal.
  const principal = useEditorStore((s) => s.editor);
  const titres =
    propres.length || !principal ? propres : titresDe(principal.document);

  // L'éditeur sélectionne le bloc dès l'appui et recadre la page : le clic
  // tomberait à côté du lien. Écouteur natif, pour passer avant l'éditeur.
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = nav.current;
    const retenir = (ev: globalThis.MouseEvent) => {
      if (ev.target instanceof Element && ev.target.closest('a')) {
        ev.preventDefault();
        ev.stopPropagation();
      }
    };
    element?.addEventListener('mousedown', retenir);
    return () => element?.removeEventListener('mousedown', retenir);
  }, [titres.length]);

  if (!titres.length && !editeur.isEditable) {
    return null;
  }

  const aller = (ev: MouseEvent, id: string) => {
    ev.preventDefault();
    const cible = document.getElementById(id);
    if (cible) {
      scrollBlockIntoView(cible);
    }
  };

  return (
    <nav
      ref={nav}
      className="dssn-sommaire"
      aria-label={t('Summary of the document')}
      contentEditable={false}
      style={{ width: '100%' }}
    >
      <p style={{ margin: '0 0 12px', fontSize: '1.5em', fontWeight: 700 }}>
        {t('Summary of the document')}
      </p>
      {titres.length ? (
        <Liste entrees={emboiter(titres)} surClic={aller} />
      ) : (
        <p style={{ margin: 0, color: '#757575', fontStyle: 'italic' }}>
          {t('The headings of the document will appear here.')}
        </p>
      )}
    </nav>
  );
};

/** Version simple, pour le Markdown et la copie vers un autre logiciel. */
const listeSimple = (entrees: Entree[]) => (
  <ul>
    {entrees.map(({ id, texte, sous }) => (
      <li key={id}>
        <p>{texte}</p>
        {sous.length > 0 && listeSimple(sous)}
      </li>
    ))}
  </ul>
);

export const SommaireBlock = createReactBlockSpec(
  { type: TYPE_SOMMAIRE, propSchema: {}, content: 'none' },
  {
    render: ({ editor }) => <Sommaire editeur={editor as unknown as Editeur} />,
    toExternalHTML: ({ editor }) => {
      const titres = titresDe(editor.document);
      return titres.length ? (
        <div>
          <p>
            <strong>{t('Summary of the document')}</strong>
          </p>
          {listeSimple(emboiter(titres))}
        </div>
      ) : (
        <p />
      );
    },
  },
);
