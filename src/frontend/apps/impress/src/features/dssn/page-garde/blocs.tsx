/**
 * Blocs de la page de garde, construits comme les blocs et mentions de Docs
 * (custom-blocks/CalloutBlock.tsx, UserMentionInlineContent.tsx).
 */
import { type BlockNoteEditor, createExtension } from '@blocknote/core';
import {
  createReactBlockSpec,
  createReactInlineContentSpec,
} from '@blocknote/react';
import i18next, { t } from 'i18next';
import { type ChangeEvent, useEffect, useRef, useState } from 'react';

import { useMediaUrl } from '@/core';
import { loopCheckDocMediaStatus } from '@/docs/doc-editor/api';
import { ANALYZE_URL } from '@/docs/doc-editor/conf';
import { useDocStore } from '@/docs/doc-management/stores/useDocStore';

import {
  DRAPEAU_SVG,
  TYPE_EMBLEME,
  TYPE_TITRE_DOCUMENT,
  TYPE_ZONE,
  Zone,
  proprietesEmbleme,
  proprietesZone,
} from './config';
import { ajouterTraductionsPageDeGarde } from './i18n';
import { StylePageDeGarde } from './styles';

const INDICATIONS: Record<Zone, string> = {
  republique: 'Country',
  devise: 'Motto',
  ministere: 'Name of the ministry',
  direction: 'Directorate (optional)',
  cadre: 'Title of the document (Enter: new line)',
  date: 'Month year',
};

/** Titre courant du document ouvert (mis à jour quand on le renomme). */
export const titreDuDocument = () =>
  useDocStore.getState().currentDoc?.title || t('Untitled document');

// --- Navigation au clavier ---------------------------------------------------

type Sens = 'up' | 'down';

/**
 * Flèches haut/bas entre les zones : le navigateur place sinon le curseur
 * « entre » deux blocs quand la zone voisine est vide, et la frappe crée un
 * paragraphe parasite. On va donc soi-même au début (ou à la fin) du bloc
 * texte voisin, en sautant le drapeau.
 */
const deplacer = (
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  editor: BlockNoteEditor<any, any, any>,
  sens: Sens,
) => {
  const { selection } = editor.prosemirrorState;
  if (!selection.empty || selection.$from.parent.type.name !== TYPE_ZONE) {
    return false;
  }
  const vue = editor.prosemirrorView;
  if (!vue || !vue.endOfTextblock(sens)) {
    return false; // encore une ligne dans la zone : comportement normal
  }
  let voisin =
    sens === 'down'
      ? editor.getNextBlock(editor.getTextCursorPosition().block)
      : editor.getPrevBlock(editor.getTextCursorPosition().block);
  while (voisin && voisin.content === undefined) {
    voisin =
      sens === 'down'
        ? editor.getNextBlock(voisin)
        : editor.getPrevBlock(voisin);
  }
  if (!voisin || !Array.isArray(voisin.content)) {
    return false;
  }
  editor.setTextCursorPosition(voisin, sens === 'down' ? 'start' : 'end');
  return true;
};

export const PageDeGardeNavigation = createExtension({
  key: 'dssn-page-garde-navigation',
  keyboardShortcuts: {
    ArrowDown: ({ editor }) => deplacer(editor, 'down'),
    ArrowUp: ({ editor }) => deplacer(editor, 'up'),
  },
});

// --- Zone de texte ------------------------------------------------------------

/**
 * Une zone de la page de garde : un bloc de texte ordinaire (gras, liens,
 * mentions, menu « / »…) dont la mise en forme suit le modèle officiel.
 * Entrée y va à la ligne (le bloc reste une zone) ; Retour arrière au début ne
 * la transforme pas en paragraphe.
 */
export const GardeTexteBlock = createReactBlockSpec(
  {
    type: TYPE_ZONE,
    propSchema: proprietesZone,
    content: 'inline',
  },
  {
    // Entrée va à la ligne dans la zone ; Retour arrière au début ne la
    // transforme pas en paragraphe (elle redevient elle-même).
    experimental_keyboard: {
      enter: 'line-break',
      resetsTo: { type: TYPE_ZONE },
    },
    render: ({ block, contentRef }) => {
      ajouterTraductionsPageDeGarde(i18next);
      const zone = block.props.zone;
      const vide = !block.content.length;
      const contenu = <div className="inline-content" ref={contentRef} />;
      return (
        <div
          className={`dssn-garde-zone${vide ? ' dssn-garde-zone--vide' : ''}`}
          data-zone={zone}
          style={
            {
              '--dssn-indication': JSON.stringify(t(INDICATIONS[zone])),
            } as React.CSSProperties
          }
        >
          <StylePageDeGarde />
          {zone === 'cadre' ? (
            <div className="dssn-garde-cadre">{contenu}</div>
          ) : (
            contenu
          )}
        </div>
      );
    },
    toExternalHTML: ({ block, contentRef }) =>
      block.props.zone === 'cadre' ? (
        <h1 ref={contentRef} />
      ) : (
        <p ref={contentRef} />
      ),
  },
  [PageDeGardeNavigation],
);

// --- Drapeau ou logo -------------------------------------------------------------

interface EditeurEmbleme {
  isEditable: boolean;
  updateBlock: (bloc: string, modif: { props: { logo: string } }) => unknown;
  uploadFile?: (
    fichier: File,
    blocId?: string,
  ) => Promise<string | Record<string, unknown>>;
}

const Embleme = ({
  editeur,
  id,
  logo,
}: {
  editeur: EditeurEmbleme;
  id: string;
  logo: string;
}) => {
  const fichier = useRef<HTMLInputElement>(null);
  const [envoi, setEnvoi] = useState(false);
  const mediaUrl = useMediaUrl();
  const arret = useRef<AbortController | undefined>(undefined);
  useEffect(() => () => arret.current?.abort(), []);

  const choisir = async (ev: ChangeEvent<HTMLInputElement>) => {
    const image = ev.target.files?.[0];
    ev.target.value = '';
    if (!image || !editeur.uploadFile) {
      return;
    }
    setEnvoi(true);
    try {
      const resultat = await editeur.uploadFile(image, id);
      const url =
        typeof resultat === 'string'
          ? resultat
          : String((resultat as { props?: { url?: string } }).props?.url ?? '');
      if (!url) {
        return;
      }
      // Comme le bloc image de Docs (UploadLoaderBlock) : le fichier est
      // d'abord analysé par le serveur, on garde l'adresse finale.
      if (url.includes(ANALYZE_URL)) {
        arret.current = new AbortController();
        const reponse = await loopCheckDocMediaStatus(
          url,
          arret.current.signal,
        );
        editeur.updateBlock(id, {
          props: { logo: `${mediaUrl}${reponse.file}` },
        });
      } else {
        editeur.updateBlock(id, { props: { logo: url } });
      }
    } catch {
      // Envoi refusé ou annulé : le drapeau (ou l'ancien logo) reste.
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <div className="dssn-garde-embleme" contentEditable={false}>
      <StylePageDeGarde />
      <div className="dssn-garde-embleme__image">
        {logo ? (
          <img src={logo} alt={t('Logo')} />
        ) : (
          <span
            role="img"
            aria-label={t('Flag of Senegal')}
            dangerouslySetInnerHTML={{ __html: DRAPEAU_SVG }}
          />
        )}
        {editeur.isEditable && editeur.uploadFile && (
          <div className="dssn-garde-embleme__actions">
            <button
              type="button"
              disabled={envoi}
              onClick={() => fichier.current?.click()}
            >
              {envoi ? t('Uploading…') : t('Change the logo')}
            </button>
            {logo && (
              <button
                type="button"
                onClick={() => editeur.updateBlock(id, { props: { logo: '' } })}
              >
                {t('Flag')}
              </button>
            )}
            <input
              ref={fichier}
              type="file"
              accept="image/*"
              hidden
              onChange={(ev) => void choisir(ev)}
            />
          </div>
        )}
      </div>
      <div className="dssn-garde-embleme__filet" />
    </div>
  );
};

export const GardeEmblemeBlock = createReactBlockSpec(
  { type: TYPE_EMBLEME, propSchema: proprietesEmbleme, content: 'none' },
  {
    render: ({ block, editor }) => {
      ajouterTraductionsPageDeGarde(i18next);
      return <Embleme editeur={editor} id={block.id} logo={block.props.logo} />;
    },
    toExternalHTML: ({ block }) =>
      block.props.logo ? <img src={block.props.logo} alt="Logo" /> : null,
  },
);

// --- Titre du document, appelé dans le texte ---------------------------------------

const TitreDocument = () => {
  const titre = useDocStore((s) => s.currentDoc?.title);
  return (
    <span className="dssn-titre-document" title={t('Title of the document')}>
      {titre || t('Untitled document')}
    </span>
  );
};

export const TitreDocumentInline = createReactInlineContentSpec(
  { type: TYPE_TITRE_DOCUMENT, propSchema: {}, content: 'none' },
  {
    render: () => <TitreDocument />,
    toExternalHTML: () => <span>{titreDuDocument()}</span>,
  },
);
