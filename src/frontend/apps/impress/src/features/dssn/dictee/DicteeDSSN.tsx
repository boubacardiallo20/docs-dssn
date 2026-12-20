/**
 * Dictée vocale DSSN : capsule flottante accrochée sous le bloc où le texte
 * s'insère (comme le panneau d'envoi d'image).
 *
 * Une « partie » dure au plus `partie_max_secondes` (2 min par défaut). La
 * barre montre le temps restant (vert, or dans les 15 dernières secondes,
 * rouge à la limite : la dictée finit alors la phrase en cours). Chaque
 * morceau coupé à une pause est transcrit par le serveur et inséré au
 * curseur ; en mode traduit, la partie est traduite d'un bloc à la fin.
 * Voir dssn/DICTEE.md.
 */
import { useBlockNoteEditor } from '@blocknote/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { docAITranslate } from '@/docs/doc-editor/api/useDocAITranslate';
import { type Doc } from '@/docs/doc-management/types';

import {
  ConfigDictee,
  ErreurDictee,
  chargerConfigDictee,
  envoyerMorceau,
} from './api';
import { Enregistreur, MorceauAudio } from './enregistreur';
import { StyleDictee } from './styles';
import { useDicteeStore } from './useDicteeStore';

const ALERTE = 15;
const TOLERANCE = 5;
const BARRES = 64;
const CONTEXTE = 400;
const VERT = '#00853F';
const OR = '#E5BF00'; // or DSSN assombri pour rester lisible sur fond clair
const ROUGE = '#E31B23';

/** Langues de sortie proposées (parmi les 15 langues DSSN de la traduction). */
const CIBLES = [
  { code: '', libelle: 'Texte tel quel' },
  { code: 'wo', libelle: '→ Wolof' },
  { code: 'en', libelle: '→ Anglais' },
  { code: 'ar', libelle: '→ Arabe' },
  { code: 'pt', libelle: '→ Portugais' },
  { code: 'es', libelle: '→ Espagnol' },
];

type Etat =
  | 'micro'
  | 'ecoute'
  | 'fin-phrase'
  | 'attente'
  | 'traduction'
  | 'terminee'
  | 'erreur';

type Repere = { pos: number; etat: 'envoi' | 'ok' | 'erreur' };

/** Fin du texte, coupée au début d'un mot. */
const finDeTexte = (texte: string, max: number) => {
  if (texte.length <= max) {
    return texte;
  }
  const fin = texte.slice(-max);
  return `…${fin.slice(fin.indexOf(' ') + 1)}`;
};

/** Ce dont le placement a besoin dans l'éditeur. */
interface EditeurDocs {
  getTextCursorPosition: () => { block: { id: string } };
  domElement?: HTMLElement;
}
const ECART = 6;

/** Bloc (élément extérieur) qui contient le curseur. */
const blocDuCurseur = (editor: EditeurDocs) => {
  try {
    const id = editor.getTextCursorPosition().block.id;
    const element = editor.domElement?.querySelector<HTMLElement>(
      `.bn-block-outer[data-id="${id}"]`,
    );
    return element ? { id, element } : null;
  } catch {
    return null;
  }
};

/** Premier parent qui fait défiler la page du document. */
const parentDefilant = (element: HTMLElement) => {
  let courant = element.parentElement;
  while (courant) {
    const { overflowY } = getComputedStyle(courant);
    if (
      (overflowY === 'auto' || overflowY === 'scroll') &&
      courant.scrollHeight > courant.clientHeight
    ) {
      return courant;
    }
    courant = courant.parentElement;
  }
  return null;
};

interface Placement {
  capsule: HTMLDivElement;
  bloc: HTMLDivElement;
  espace: HTMLStyleElement;
  suivre: { current: boolean };
}

/**
 * Place l'enregistreur juste sous le bloc où le texte s'insère, sur la
 * largeur du texte, et écarte les blocs suivants : il se comporte comme un
 * bloc du document, sans en faire partie (rien n'est enregistré ni partagé).
 */
const placerSousLeCurseur = (
  editor: EditeurDocs,
  { capsule, bloc, espace, suivre }: Placement,
) => {
  const cible = blocDuCurseur(editor);
  if (!cible) {
    return;
  }
  const texte =
    cible.element.querySelector<HTMLElement>('.bn-block-content') ??
    cible.element;
  const zone = texte.getBoundingClientRect();
  const dessous = cible.element.getBoundingClientRect().bottom;
  if (zone.width === 0) {
    return;
  }

  const regle = `.bn-block-outer[data-id="${cible.id}"] { margin-bottom: ${
    bloc.offsetHeight + 2 * ECART
  }px !important; }`;
  if (espace.textContent !== regle) {
    espace.textContent = regle;
  }

  const haut = dessous + ECART;
  const defilant = parentDefilant(cible.element);
  const cadre = defilant?.getBoundingClientRect() ?? {
    top: 0,
    bottom: window.innerHeight,
  };

  // Le texte dicté grandit : faire suivre la page, comme pendant la frappe.
  const depasse = haut + capsule.offsetHeight + ECART - cadre.bottom;
  if (suivre.current && depasse > 0 && haut < cadre.bottom) {
    (defilant ?? document.scrollingElement)?.scrollBy({
      top: depasse + 24,
      behavior: 'smooth',
    });
  }
  suivre.current = false;

  capsule.style.left = `${zone.left}px`;
  capsule.style.width = `${zone.width}px`;
  capsule.style.top = `${haut}px`;
  // Ne pas déborder sur l'en-tête quand le bloc remonte hors de la page.
  const coupeHaut = Math.max(0, cadre.top - haut);
  const coupeBas = Math.max(0, haut + capsule.offsetHeight - cadre.bottom);
  capsule.style.clipPath = `inset(${coupeHaut}px -24px ${coupeBas}px -24px)`;
  capsule.style.visibility = 'visible';
};

const minutes = (s: number) =>
  `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export const DicteeDSSN = ({ doc }: { doc: Doc }) => {
  const { ouvert, setDisponible } = useDicteeStore();
  const [config, setConfig] = useState<ConfigDictee | null>(null);
  const [partie, setPartie] = useState(1);

  useEffect(() => {
    void chargerConfigDictee().then(setConfig);
  }, []);

  const disponible = !!(config?.active && doc.abilities?.ai_transform);
  useEffect(() => {
    setDisponible(disponible);
    return () => setDisponible(false);
  }, [disponible, setDisponible]);

  if (!ouvert || !disponible || !config) {
    return null;
  }
  return createPortal(
    <>
      <StyleDictee />
      <Capsule
        key={partie}
        partie={partie}
        config={config}
        docId={doc.id}
        onContinuer={() => setPartie((p) => p + 1)}
      />
    </>,
    document.body,
  );
};

interface CapsuleProps {
  partie: number;
  config: ConfigDictee;
  docId: string;
  onContinuer: () => void;
}

const Capsule = ({ partie, config, docId, onContinuer }: CapsuleProps) => {
  const editor = useBlockNoteEditor();
  const fermer = useDicteeStore((s) => s.fermer);
  const limite = config.partie_max_secondes;
  const langue = config.langues[0] ?? 'fr';

  const [etat, setEtat] = useState<Etat>('micro');
  const [message, setMessage] = useState('');
  const [apercu, setApercu] = useState('');
  const [enCours, setEnCours] = useState(0);
  const [reperes, setReperes] = useState<Repere[]>([]);
  const [cible, setCible] = useState('');
  const [bilan, setBilan] = useState({ morceaux: 0, duree: 0 });

  // Références lues par l'animation et les rappels (pas de rendu React par image).
  const etatRef = useRef<Etat>('micro');
  const cibleRef = useRef('');
  const capsuleRef = useRef<HTMLDivElement>(null);
  const blocRef = useRef<HTMLDivElement>(null);
  const suivre = useRef(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rempliRef = useRef<HTMLDivElement>(null);
  const teteRef = useRef<HTMLDivElement>(null);
  const tempsRef = useRef<HTMLDivElement>(null);
  const detailRef = useRef<HTMLSpanElement>(null);
  const niveau = useRef(0);
  const niveaux = useRef<number[]>(Array.from({ length: BARRES }, () => 0.03));
  const debut = useRef<number | null>(null);
  const tempsFinal = useRef<number | null>(null);
  const enregistreur = useRef<Enregistreur | null>(null);
  const texte = useRef('');
  const resultats = useRef(new Map<number, string | null>());
  const prochain = useRef(0);
  const envoyes = useRef(0);
  const recus = useRef(0);
  const enregistrementFini = useRef(false);
  const finalise = useRef(false);
  const insertions = useRef(0);

  const changerEtat = useCallback((e: Etat) => {
    etatRef.current = e;
    setEtat(e);
  }, []);

  const ecoule = () =>
    tempsFinal.current ??
    (debut.current === null ? 0 : (performance.now() - debut.current) / 1000);

  const inserer = useCallback(
    (morceau: string) => {
      if (!morceau) {
        return;
      }
      let espace = insertions.current > 0;
      if (!espace) {
        const { $from } = editor.prosemirrorState.selection;
        const avant = $from.parent.textBetween(
          Math.max(0, $from.parentOffset - 1),
          $from.parentOffset,
        );
        espace = avant !== '' && !/\s/.test(avant);
      }
      editor.insertInlineContent((espace ? ' ' : '') + morceau);
      insertions.current += 1;
      suivre.current = true;
    },
    [editor],
  );

  const finaliser = useCallback(async () => {
    if (
      finalise.current ||
      !enregistrementFini.current ||
      recus.current < envoyes.current
    ) {
      return;
    }
    finalise.current = true;
    setBilan({ morceaux: envoyes.current, duree: tempsFinal.current ?? 0 });
    if (etatRef.current === 'erreur') {
      return;
    }
    if (cibleRef.current && texte.current) {
      changerEtat('traduction');
      try {
        const { answer } = await docAITranslate({
          docId,
          text: texte.current,
          language: cibleRef.current,
        });
        inserer(answer.trim());
        changerEtat('terminee');
      } catch {
        setMessage(
          'Traduction impossible pour l’instant (limite d’usage de l’IA ?). ' +
            'Le texte dicté est affiché ci-dessus : « Insérer tel quel » le garde.',
        );
        changerEtat('erreur');
      }
      return;
    }
    changerEtat('terminee');
  }, [changerEtat, docId, inserer]);

  const verser = useCallback(() => {
    while (resultats.current.has(prochain.current)) {
      const recu = resultats.current.get(prochain.current);
      resultats.current.delete(prochain.current);
      prochain.current += 1;
      if (recu) {
        texte.current = `${texte.current} ${recu}`.trim();
        setApercu(texte.current);
        if (!cibleRef.current) {
          inserer(recu);
        }
      }
    }
    void finaliser();
  }, [finaliser, inserer]);

  const marquer = (index: number, etatRepere: Repere['etat']) =>
    setReperes((liste) =>
      liste.map((r, i) => (i === index ? { ...r, etat: etatRepere } : r)),
    );

  // Démarrage de l'enregistrement.
  useEffect(() => {
    const onMorceau = ({ index, wav }: MorceauAudio) => {
      if (enregistreur.current !== enr) {
        return;
      }
      envoyes.current += 1;
      setReperes((liste) => [...liste, { pos: ecoule(), etat: 'envoi' }]);
      setEnCours((n) => n + 1);
      envoyerMorceau(docId, wav, langue, texte.current.slice(-CONTEXTE))
        .then((r) => {
          resultats.current.set(index, r.texte);
          marquer(index, 'ok');
        })
        .catch((erreur: ErreurDictee) => {
          resultats.current.set(index, null);
          marquer(index, 'erreur');
          setMessage(erreur.message);
          if (erreur.statut === 429) {
            enr.arreter();
          }
        })
        .finally(() => {
          recus.current += 1;
          setEnCours((n) => n - 1);
          verser();
        });
    };

    const enr = new Enregistreur({
      morceauMaxSecondes: config.morceau_max_secondes,
      onNiveau: (n) => {
        niveau.current = n;
      },
      onMorceau,
      onFin: () => {
        if (enregistreur.current !== enr) {
          return;
        }
        tempsFinal.current = Math.min(ecoule(), limite + TOLERANCE);
        enregistrementFini.current = true;
        if (etatRef.current !== 'erreur') {
          changerEtat('attente');
        }
        void finaliser();
      },
    });
    enregistreur.current = enr;
    enr
      .demarrer()
      .then(() => {
        if (enregistreur.current === enr) {
          debut.current = performance.now();
          changerEtat('ecoute');
        }
      })
      .catch(() => {
        setMessage(
          'Le micro n’est pas accessible : autorisez-le dans le navigateur ' +
            '(icône à gauche de l’adresse), puis relancez la dictée.',
        );
        changerEtat('erreur');
      });
    return () => {
      enregistreur.current = null;
      enr.annuler();
    };
    // Une seule fois par partie (la capsule est recréée pour la suivante).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Animation : onde, barre de progression, chronomètre.
  useEffect(() => {
    // Feuille de style qui écarte les blocs suivants pour faire de la place
    // à l'enregistreur (aucune modification du document lui-même).
    const espace = document.createElement('style');
    espace.dataset.dssn = 'dictee';
    document.head.appendChild(espace);
    let image = 0;
    let dernierPas = 0;
    const boucle = (maintenant: number) => {
      const t = ecoule();
      const e = etatRef.current;
      const actif = e === 'ecoute' || e === 'fin-phrase';
      const couleur =
        e === 'terminee'
          ? VERT
          : t >= limite
            ? ROUGE
            : t >= limite - ALERTE
              ? OR
              : VERT;
      capsuleRef.current?.style.setProperty('--dssn-accent', couleur);

      // Se placer sous le bloc où le texte s'insère (comme le panneau
      // d'envoi d'image), et faire défiler la page si la capsule en sort.
      if (capsuleRef.current && blocRef.current) {
        placerSousLeCurseur(editor, {
          capsule: capsuleRef.current,
          bloc: blocRef.current,
          espace,
          suivre,
        });
      }

      if (actif && t >= limite && e === 'ecoute') {
        changerEtat('fin-phrase');
        enregistreur.current?.demanderFin(TOLERANCE);
      }

      const p = Math.min(t / limite, 1) * 100;
      if (rempliRef.current && teteRef.current) {
        rempliRef.current.style.width = `${p}%`;
        teteRef.current.style.left = `${p}%`;
      }
      if (tempsRef.current) {
        tempsRef.current.innerHTML = `${minutes(t)} <small>/ ${minutes(limite)}</small>`;
      }
      if (detailRef.current && e === 'ecoute') {
        const reste = Math.ceil(limite - t);
        detailRef.current.textContent =
          reste <= ALERTE
            ? `encore ${reste} s`
            : niveau.current > 0.12
              ? 'écoute…'
              : 'en attente de votre voix';
      }

      // Onde : une barre toutes les 50 ms, lissée.
      if (maintenant - dernierPas > 50) {
        dernierPas = maintenant;
        const cibleNiveau = actif ? Math.max(0.03, niveau.current) : 0.03;
        const liste = niveaux.current;
        liste.shift();
        liste.push(liste[liste.length - 1] * 0.35 + cibleNiveau * 0.65);
      }
      dessiner(canvasRef.current, niveaux.current, couleur);
      image = requestAnimationFrame(boucle);
    };
    image = requestAnimationFrame(boucle);
    return () => {
      cancelAnimationFrame(image);
      espace.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const terminer = () => enregistreur.current?.arreter();
  const annuler = () => {
    enregistreur.current?.annuler();
  };

  // Échap : annule la partie en cours, ou ferme la capsule.
  useEffect(() => {
    const touche = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape') {
        return;
      }
      const e = etatRef.current;
      if (e === 'ecoute' || e === 'fin-phrase' || e === 'micro') {
        annuler();
      } else {
        fermer();
      }
    };
    window.addEventListener('keydown', touche);
    return () => window.removeEventListener('keydown', touche);
  }, [fermer]);

  const enregistre =
    etat === 'micro' || etat === 'ecoute' || etat === 'fin-phrase';
  const libelle: Record<Etat, string> = {
    micro: 'autorisation du micro…',
    ecoute: '',
    'fin-phrase': 'limite atteinte · fin de phrase…',
    attente: 'dernières transcriptions…',
    traduction: 'traduction en cours…',
    terminee: 'insérée ✓',
    erreur: 'interrompue',
  };
  const info: Record<Etat, string> = {
    micro: 'Autorisez le micro si le navigateur le demande.',
    ecoute: cible
      ? 'Parlez normalement : la partie sera traduite quand vous terminerez.'
      : 'Parlez normalement : le texte arrive à chaque pause.',
    'fin-phrase': 'La dictée s’arrête à la prochaine pause (5 s au plus).',
    attente: 'Les derniers morceaux reviennent…',
    traduction: 'Traduction de la partie par l’IA…',
    terminee: `${bilan.morceaux} morceau${bilan.morceaux > 1 ? 'x' : ''} · ${minutes(
      bilan.duree,
    )} de dictée · relisez avant de valider (Ctrl+Z pour annuler).`,
    erreur: '',
  };

  return (
    <div
      ref={capsuleRef}
      className="dssn-dictee"
      data-etat={etat}
      role="region"
      aria-label="Dictée vocale"
    >
      {/* Bloc gris, sur le modèle du bloc « Ajouter un audio » de Docs. */}
      <div ref={blocRef} className="dssn-dictee__bloc">
        <span className="dssn-dictee__micro" aria-hidden>
          <IconeMicro />
        </span>
        <span className="dssn-dictee__etat" aria-live="polite">
          Dictée · partie {partie} ·{' '}
          <span ref={detailRef}>{libelle[etat] || 'écoute…'}</span>
        </span>
        <canvas ref={canvasRef} aria-hidden />
        <span ref={tempsRef} className="dssn-dictee__temps" />
        <div className="dssn-dictee__piste">
          <div ref={rempliRef} className="dssn-dictee__rempli" />
          <div ref={teteRef} className="dssn-dictee__tete" />
          {reperes.map((r, i) => (
            <div
              key={i}
              className={`dssn-dictee__repere ${r.etat}`}
              style={{ left: `${Math.min(r.pos / limite, 1) * 100}%` }}
            />
          ))}
        </div>
      </div>

      {/* Panneau blanc, sur le modèle du panneau « Upload / Embed ». */}
      <div className="dssn-dictee__panneau">
        <div className="dssn-dictee__actions">
          {(enregistre || etat === 'attente') && (
            <>
              <label className="dssn-dictee__choix">
                Insérer
                <select
                  value={cible}
                  disabled={etat === 'attente'}
                  title="Insérer le texte tel quel, ou traduit à la fin de la partie"
                  onChange={(ev) => {
                    cibleRef.current = ev.target.value;
                    setCible(ev.target.value);
                  }}
                >
                  {CIBLES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.libelle}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className="principal"
                onClick={terminer}
                disabled={!enregistre}
              >
                <IconeStop /> Terminer la partie
              </button>
            </>
          )}
          {etat === 'traduction' && (
            <span className="dssn-dictee__miroir dssn-dictee__miroir--large" />
          )}
          {(etat === 'terminee' || etat === 'erreur') && (
            <>
              {etat === 'erreur' && cible && texte.current && (
                <button
                  onClick={() => {
                    inserer(texte.current);
                    changerEtat('terminee');
                  }}
                >
                  Insérer tel quel
                </button>
              )}
              <button onClick={fermer}>Fermer</button>
              <button className="principal" onClick={onContinuer} autoFocus>
                <IconeRec /> Continuer — partie {partie + 1}
              </button>
            </>
          )}
        </div>

        {cible && apercu && (
          <div className="dssn-dictee__apercu">{finDeTexte(apercu, 220)}</div>
        )}

        <div className="dssn-dictee__sous">
          <span className={message ? 'erreur' : undefined}>
            {message || info[etat]}{' '}
            {enCours > 0 && <span className="dssn-dictee__miroir" />}
          </span>
          <span>{enregistre ? 'Échap : annuler' : 'Échap : fermer'}</span>
        </div>
      </div>
    </div>
  );
};

/** Onde en barres arrondies, les plus récentes à droite et plus vives. */
const dessiner = (
  canvas: HTMLCanvasElement | null,
  niveaux: number[],
  couleur: string,
) => {
  const ctx = canvas?.getContext('2d');
  if (!canvas || !ctx) {
    return;
  }
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const pas = w / niveaux.length;
  const largeur = Math.max(2, pas * 0.55);
  niveaux.forEach((v, i) => {
    const hauteur = Math.max(3, Math.min(1, v) * (h - 4));
    ctx.globalAlpha = 0.2 + (i / niveaux.length) * 0.8;
    ctx.fillStyle = couleur;
    ctx.beginPath();
    ctx.roundRect(
      i * pas + (pas - largeur) / 2,
      (h - hauteur) / 2,
      largeur,
      hauteur,
      largeur / 2,
    );
    ctx.fill();
  });
  ctx.globalAlpha = 1;
};

const IconeStop = () => (
  <svg className="dssn-dictee__icone" viewBox="0 0 16 16" aria-hidden="true">
    <rect x="3.5" y="3.5" width="9" height="9" rx="2" fill="currentColor" />
  </svg>
);

const IconeRec = () => (
  <svg className="dssn-dictee__icone" viewBox="0 0 16 16" aria-hidden="true">
    <circle cx="8" cy="8" r="5" fill="currentColor" />
  </svg>
);

const IconeMicro = () => (
  <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
    <path
      fill="currentColor"
      d="M12 14a3 3 0 0 0 3-3V5a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2Z"
    />
  </svg>
);
