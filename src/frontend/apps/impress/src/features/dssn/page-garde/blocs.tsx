/**
 * Blocs de la page de garde, construits comme les blocs et mentions de Docs
 * (custom-blocks/CalloutBlock.tsx, UserMentionInlineContent.tsx).
 */
import {
  createReactBlockSpec,
  createReactInlineContentSpec,
} from '@blocknote/react';
import { VariantType, useToastProvider } from '@gouvfr-lasuite/ui-components';
import i18next, { t } from 'i18next';
import {
  type ChangeEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';

import { useMediaUrl } from '@/core';
import { loopCheckDocMediaStatus } from '@/docs/doc-editor/api';
import { ANALYZE_URL } from '@/docs/doc-editor/conf';
import { useDocStore } from '@/docs/doc-management/stores/useDocStore';

import { PageDeGardeClavier } from './clavier';
import {
  CADRE,
  DRAPEAU_SVG,
  EMBLEME,
  FILET,
  IMAGE_DATE,
  LARGEUR_UTILE,
  TYPE_EMBLEME,
  TYPE_TITRE_DOCUMENT,
  TYPE_ZONE,
  Zone,
  emblemeValide,
  imageValide,
  proprietesEmbleme,
  proprietesZone,
  tailleImage,
  zoneValidee,
} from './config';
import { ajouterTraductionsPageDeGarde } from './i18n';
import { CSS_PAGE_DE_GARDE, StylePageDeGarde } from './styles';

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

// --- Affichage vivant ou copie figée ---------------------------------------------

/**
 * Vrai une fois le bloc affiché dans l'éditeur. L'export HTML et la copie
 * figent le premier rendu du bloc : il ne contient donc ni bouton ni poignée,
 * et emporte sa feuille de style.
 */
const useVivant = () => {
  const [vivant, setVivant] = useState(false);
  useEffect(() => {
    const image = requestAnimationFrame(() => setVivant(true));
    return () => cancelAnimationFrame(image);
  }, []);
  return vivant;
};

interface EditeurVoisins {
  getPrevBlock: (bloc: string) => { type: string } | undefined;
}

/** Styles de la copie figée, une seule fois par page de garde. */
const StyleFige = ({
  editeur,
  id,
}: {
  editeur: EditeurVoisins;
  id: string;
}) => {
  const precedent = editeur.getPrevBlock(id)?.type;
  return precedent === TYPE_ZONE || precedent === TYPE_EMBLEME ? null : (
    <style>{CSS_PAGE_DE_GARDE}</style>
  );
};

// --- Envoi d'une image ----------------------------------------------------------

interface EditeurImage {
  isEditable: boolean;
  getBlock: (bloc: string) => unknown;
  uploadFile?: (
    fichier: File,
    blocId?: string,
  ) => Promise<string | Record<string, unknown>>;
}

/** Choix et envoi d'une image ; `surImage` reçoit son adresse finale. */
const useEnvoiImage = (
  editeur: EditeurImage,
  id: string,
  surImage: (url: string) => void,
) => {
  const fichier = useRef<HTMLInputElement>(null);
  const [envoi, setEnvoi] = useState(false);
  const mediaUrl = useMediaUrl();
  const { toast } = useToastProvider();
  const arret = useRef<AbortController | undefined>(undefined);
  useEffect(() => () => arret.current?.abort(), []);

  const choisir = async (ev: ChangeEvent<HTMLInputElement>) => {
    const image = ev.target.files?.[0];
    ev.target.value = '';
    if (!image || !editeur.uploadFile) {
      return;
    }
    const echec = (message: string) => toast(message, VariantType.ERROR);
    // Le filtre du sélecteur de fichiers se contourne (« Tous les fichiers »).
    if (!image.type.startsWith('image/')) {
      echec(t('This file is not an image.'));
      return;
    }
    // Pendant l'envoi, un autre auteur a pu supprimer le bloc.
    const enregistrer = (url: string) => {
      if (editeur.isEditable && editeur.getBlock(id) && imageValide(url)) {
        surImage(url);
      }
    };
    setEnvoi(true);
    let url: string;
    try {
      const resultat = await editeur.uploadFile(image, id);
      url =
        typeof resultat === 'string'
          ? resultat
          : String((resultat as { props?: { url?: string } }).props?.url ?? '');
    } catch {
      // Envoi refusé : l'éditeur a déjà affiché la raison (useUploadFile).
      setEnvoi(false);
      return;
    }
    try {
      // Comme le bloc image de Docs (UploadLoaderBlock) : le fichier est
      // d'abord analysé par le serveur, on garde l'adresse finale.
      if (url.includes(ANALYZE_URL)) {
        arret.current = new AbortController();
        const reponse = await loopCheckDocMediaStatus(
          url,
          arret.current.signal,
        );
        enregistrer(`${mediaUrl}${reponse.file}`);
      } else {
        enregistrer(url);
      }
    } catch (erreur) {
      // Bloc supprimé ou page quittée pendant l'analyse : rien à signaler.
      if (!arret.current?.signal.aborted) {
        console.error('Error analyzing file:', erreur);
        echec(t('The antivirus has detected an anomaly in your file.'));
      }
    } finally {
      setEnvoi(false);
    }
  };

  return {
    envoi,
    ouvrir: () => fichier.current?.click(),
    champ: (
      <input
        ref={fichier}
        type="file"
        accept="image/*"
        hidden
        onChange={(ev) => void choisir(ev)}
      />
    ),
  };
};

// --- Redimensionnement --------------------------------------------------------

/** L'éditeur affiche 1 pt = 4/3 px (voir styles.ts). */
const PX_PAR_POINT = 4 / 3;

/**
 * Redimensionnement par les poignées, comme les images de Docs
 * (ResizableFileBlockWrapper de BlockNote, réservé aux blocs de fichier) : la
 * largeur suit la souris, et n'est enregistrée qu'au relâchement.
 */
const useRedimension = (
  limites: Parameters<typeof tailleImage>[0],
  /** Élément centré : il grandit des deux côtés à la fois. */
  centree: boolean,
  surLargeur: (points: number) => void,
  /** Largeur en part de la page (filets, cadre) et non en pixels fixes. */
  relative = false,
) => {
  const cadre = useRef<HTMLDivElement>(null);
  const depart = useRef<{ x: number; largeur: number; sens: 1 | -1 }>(null);
  const [largeur, setLargeur] = useState<number>();

  const calculer = (ev: PointerEvent<HTMLDivElement>) => {
    if (!depart.current) {
      return undefined;
    }
    const pxParPoint = relative
      ? (cadre.current?.parentElement?.clientWidth || 1) / LARGEUR_UTILE
      : PX_PAR_POINT;
    // Sans <img>, c'est le drapeau (3 × 2) ; un filet ou le cadre n'ont pas
    // de limite de hauteur.
    const img = cadre.current?.querySelector<HTMLImageElement>(':scope > img');
    const [l, h] = img ? [img.naturalWidth, img.naturalHeight] : [3, 2];
    if (!l || !h) {
      return undefined;
    }
    const { x, largeur: initiale, sens } = depart.current;
    const voulue = Math.max(
      1,
      initiale + sens * (ev.clientX - x) * (centree ? 2 : 1),
    );
    return Math.round(tailleImage(limites, l, h, voulue / pxParPoint).largeur);
  };
  const finir = () => {
    depart.current = null;
    setLargeur(undefined);
  };

  const poignee = (cote: 'left' | 'right') => (
    <div
      className="bn-resize-handle"
      contentEditable={false}
      style={{ [cote]: '4px' }}
      onMouseDown={(ev) => ev.preventDefault()}
      onPointerDown={(ev) => {
        if (ev.button !== 0 || !cadre.current) {
          return;
        }
        ev.currentTarget.setPointerCapture(ev.pointerId);
        depart.current = {
          x: ev.clientX,
          largeur: cadre.current.clientWidth,
          sens: cote === 'right' ? 1 : -1,
        };
      }}
      onPointerMove={(ev) => {
        const nouvelle = calculer(ev);
        if (nouvelle) {
          setLargeur(nouvelle);
        }
      }}
      onPointerUp={(ev) => {
        const nouvelle = calculer(ev);
        // Un simple clic sur la poignée ne change rien.
        if (nouvelle && largeur !== undefined) {
          surLargeur(nouvelle);
        }
        finir();
      }}
      onPointerCancel={finir}
    />
  );

  return { cadre, largeur, poignee };
};

/** Points → part de la largeur de la page. */
const enPourcent = (points: number) => `${(points / LARGEUR_UTILE) * 100}%`;

/** Filet tricolore (sous le drapeau, au-dessus du titre encadré). */
const Filet = ({
  editeur,
  id,
  largeurFilet,
  modifiable,
}: {
  modifiable: boolean;
  editeur: {
    updateBlock: (
      bloc: string,
      modif: { props: { largeurFilet: number } },
    ) => unknown;
  };
  id: string;
  largeurFilet: number;
}) => {
  const { cadre, largeur, poignee } = useRedimension(
    FILET,
    true,
    (points) => editeur.updateBlock(id, { props: { largeurFilet: points } }),
    true,
  );
  const affichee = largeur ?? largeurFilet;
  return (
    <div
      ref={cadre}
      contentEditable={false}
      className={`dssn-garde-filet${modifiable ? ' dssn-garde-redimension' : ''}${largeur ? ' dssn-garde-tire' : ''}`}
      style={affichee ? { width: enPourcent(affichee) } : undefined}
    >
      {modifiable && (
        <>
          {poignee('left')}
          {poignee('right')}
        </>
      )}
    </div>
  );
};

/** Cadre du titre : le texte (`children`) reste celui du bloc. */
const Cadre = ({
  editeur,
  id,
  largeurCadre,
  modifiable,
  children,
}: {
  modifiable: boolean;
  editeur: {
    updateBlock: (
      bloc: string,
      modif: { props: { largeurCadre: number } },
    ) => unknown;
  };
  id: string;
  largeurCadre: number;
  children: ReactNode;
}) => {
  const { cadre, largeur, poignee } = useRedimension(
    CADRE,
    true,
    (points) => editeur.updateBlock(id, { props: { largeurCadre: points } }),
    true,
  );
  const affichee = largeur ?? largeurCadre;
  return (
    <div
      ref={cadre}
      className={`dssn-garde-cadre${modifiable ? ' dssn-garde-redimension' : ''}${largeur ? ' dssn-garde-tire' : ''}`}
      style={affichee ? { width: enPourcent(affichee) } : undefined}
    >
      {children}
      {modifiable && (
        <>
          {poignee('left')}
          {poignee('right')}
        </>
      )}
    </div>
  );
};

// --- Boutons d'une image -----------------------------------------------------------

/** Choisir, changer ou retirer une image : affichés dans l'éditeur seulement. */
const Commandes = ({
  className,
  editeur,
  id,
  choisir,
  surImage,
  retirer,
  surRetrait,
}: {
  className: string;
  editeur: EditeurImage;
  id: string;
  choisir: string;
  surImage: (url: string) => void;
  /** Libellé du retrait ; vide = rien à retirer. */
  retirer: string;
  surRetrait: () => void;
}) => {
  const { envoi, ouvrir, champ } = useEnvoiImage(editeur, id, surImage);
  return (
    <div className={className}>
      <button type="button" disabled={envoi} onClick={ouvrir}>
        {envoi ? t('Uploading…') : choisir}
      </button>
      {retirer && (
        <button type="button" disabled={envoi} onClick={surRetrait}>
          {retirer}
        </button>
      )}
      {champ}
    </div>
  );
};

// --- Image à gauche de la date -----------------------------------------------------

interface EditeurImageDate extends EditeurImage {
  updateBlock: (
    bloc: string,
    modif: { props: { image?: string; largeurImage?: number } },
  ) => unknown;
}

/** Facultative : signature, cachet, logo d'un partenaire, illustration… */
const ImageDate = ({
  editeur,
  id,
  image,
  largeurImage,
  modifiable,
}: {
  editeur: EditeurImageDate;
  id: string;
  image: string;
  largeurImage: number;
  modifiable: boolean;
}) => {
  const [illisible, setIllisible] = useState('');
  const { cadre, largeur, poignee } = useRedimension(
    IMAGE_DATE,
    false,
    (points) => editeur.updateBlock(id, { props: { largeurImage: points } }),
  );
  const lisible = !!image && illisible !== image;
  const commandes = modifiable && !!editeur.uploadFile;
  if (!lisible && !commandes) {
    return null;
  }
  const affichee = lisible ? (largeur ?? largeurImage) : 0;
  return (
    <div className="dssn-garde-image" contentEditable={false}>
      <div
        ref={cadre}
        className={`dssn-garde-image__cadre${modifiable ? ' dssn-garde-redimension' : ''}${affichee ? ' dssn-garde-image__cadre--choisie' : ''}${largeur ? ' dssn-garde-tire' : ''}`}
        style={affichee ? { width: affichee * PX_PAR_POINT } : undefined}
      >
        {lisible && (
          <img
            src={image}
            alt=""
            draggable={false}
            onError={() => setIllisible(image)}
          />
        )}
        {lisible && modifiable && (
          <>
            {poignee('left')}
            {poignee('right')}
          </>
        )}
        {commandes && (
          <Commandes
            className="dssn-garde-image__actions"
            editeur={editeur}
            id={id}
            choisir={image ? t('Change the image') : t('Add an image')}
            surImage={(url) =>
              editeur.updateBlock(id, { props: { image: url } })
            }
            retirer={image ? t('Remove the image') : ''}
            surRetrait={() =>
              editeur.updateBlock(id, { props: { image: '', largeurImage: 0 } })
            }
          />
        )}
      </div>
    </div>
  );
};

// --- Zone de texte ------------------------------------------------------------

const ZoneDeTexte = ({
  editeur,
  id,
  vide,
  zone,
  image,
  largeurImage,
  largeurCadre,
  largeurFilet,
  children,
}: ReturnType<typeof zoneValidee> & {
  editeur: EditeurImageDate &
    EditeurVoisins & {
      updateBlock: (
        bloc: string,
        modif: { props: { largeurCadre?: number; largeurFilet?: number } },
      ) => unknown;
    };
  id: string;
  vide: boolean;
  /** Le texte de la zone. */
  children: ReactNode;
}) => {
  ajouterTraductionsPageDeGarde(i18next);
  const vivant = useVivant();
  const modifiable = vivant && editeur.isEditable;
  return (
    <div
      className={`dssn-garde-zone${vide && !image ? ' dssn-garde-zone--vide' : ''}${image ? ' dssn-garde-zone--image' : ''}`}
      data-zone={zone}
      style={
        vivant
          ? ({
              '--dssn-indication': JSON.stringify(t(INDICATIONS[zone])),
            } as React.CSSProperties)
          : undefined
      }
    >
      {vivant ? <StylePageDeGarde /> : <StyleFige editeur={editeur} id={id} />}
      {zone === 'date' && (
        <ImageDate
          editeur={editeur}
          id={id}
          image={image}
          largeurImage={largeurImage}
          modifiable={modifiable}
        />
      )}
      {zone === 'cadre' ? (
        <>
          <Filet
            editeur={editeur}
            id={id}
            largeurFilet={largeurFilet}
            modifiable={modifiable}
          />
          <Cadre
            editeur={editeur}
            id={id}
            largeurCadre={largeurCadre}
            modifiable={modifiable}
          >
            {children}
          </Cadre>
        </>
      ) : (
        children
      )}
    </div>
  );
};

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
    render: ({ block, editor, contentRef }) => (
      <ZoneDeTexte
        editeur={editor}
        id={block.id}
        vide={!block.content.length}
        {...zoneValidee(block.props)}
      >
        <div className="inline-content" ref={contentRef} />
      </ZoneDeTexte>
    ),
    toExternalHTML: ({ block, contentRef }) => {
      const { zone, image } = zoneValidee(block.props);
      if (zone === 'cadre') {
        return <h1 ref={contentRef} />;
      }
      return image ? (
        <div>
          <img src={image} alt="" />
          <p ref={contentRef} />
        </div>
      ) : (
        <p ref={contentRef} />
      );
    },
  },
  [PageDeGardeClavier()],
);

// --- Drapeau ou logo -------------------------------------------------------------

interface EditeurEmbleme extends EditeurImage {
  updateBlock: (
    bloc: string,
    modif: {
      props: { logo?: string; largeurLogo?: number; largeurFilet?: number };
    },
  ) => unknown;
}

const Embleme = ({
  editeur,
  id,
  logo,
  largeurLogo,
  largeurFilet,
}: {
  editeur: EditeurEmbleme & EditeurVoisins;
  id: string;
  logo: string;
  largeurLogo: number;
  largeurFilet: number;
}) => {
  ajouterTraductionsPageDeGarde(i18next);
  const vivant = useVivant();
  const modifiable = vivant && editeur.isEditable;
  const [illisible, setIllisible] = useState('');
  const { cadre, largeur, poignee } = useRedimension(EMBLEME, true, (points) =>
    editeur.updateBlock(id, { props: { largeurLogo: points } }),
  );
  const affichee = largeur ?? largeurLogo;

  return (
    <div className="dssn-garde-embleme" contentEditable={false}>
      {vivant ? <StylePageDeGarde /> : <StyleFige editeur={editeur} id={id} />}
      <div
        ref={cadre}
        className={`dssn-garde-embleme__image${modifiable ? ' dssn-garde-redimension' : ''}${affichee ? ' dssn-garde-embleme__image--choisie' : ''}${largeur ? ' dssn-garde-tire' : ''}`}
        style={affichee ? { width: affichee * PX_PAR_POINT } : undefined}
      >
        {/* Logo introuvable : le drapeau, comme dans les exports. */}
        {logo && illisible !== logo ? (
          <img
            src={logo}
            alt={t('Logo')}
            draggable={false}
            onError={() => setIllisible(logo)}
          />
        ) : (
          <span
            role="img"
            aria-label={t('Flag of Senegal')}
            dangerouslySetInnerHTML={{ __html: DRAPEAU_SVG }}
          />
        )}
        {modifiable && (
          <>
            {poignee('left')}
            {poignee('right')}
          </>
        )}
        {modifiable && editeur.uploadFile && (
          <Commandes
            className="dssn-garde-embleme__actions"
            editeur={editeur}
            id={id}
            choisir={t('Change the logo')}
            surImage={(url) =>
              editeur.updateBlock(id, { props: { logo: url } })
            }
            retirer={logo ? t('Flag') : ''}
            surRetrait={() =>
              editeur.updateBlock(id, { props: { logo: '', largeurLogo: 0 } })
            }
          />
        )}
      </div>
      <Filet
        editeur={editeur}
        id={id}
        largeurFilet={largeurFilet}
        modifiable={modifiable}
      />
    </div>
  );
};

export const GardeEmblemeBlock = createReactBlockSpec(
  { type: TYPE_EMBLEME, propSchema: proprietesEmbleme, content: 'none' },
  {
    render: ({ block, editor }) => (
      <Embleme editeur={editor} id={block.id} {...emblemeValide(block.props)} />
    ),
    // Toujours un élément : BlockNote échoue si un bloc n'en rend aucun
    // (Markdown, copie). Le drapeau, décoratif, est omis hors de Docs.
    toExternalHTML: ({ block }) => {
      const { logo } = emblemeValide(block.props);
      return logo ? <img src={logo} alt="Logo" /> : <p />;
    },
  },
);

// --- Titre du document, appelé dans le texte ---------------------------------------

const TitreDocument = () => {
  const titre = useDocStore((s) => s.currentDoc?.title);
  return (
    <span
      className={`dssn-titre-document${titre ? '' : ' dssn-titre-document--vide'}`}
      title={t('Title of the document')}
    >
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
