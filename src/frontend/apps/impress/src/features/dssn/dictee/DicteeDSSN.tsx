/**
 * Dictée vocale DSSN : enregistreur placé sous le bloc où le texte s'insère.
 *
 * Il reprend le code existant de Docs :
 * - le bloc gris est celui des blocs fichier (classes `bn-add-file-button`
 *   dans un conteneur `[data-file-block]`), y compris le mode sombre ;
 * - le panneau est le `FilePanel` de BlockNote (onglets, boutons), affiché
 *   dans la racine de l'éditeur comme le panneau « Upload / Embed » ;
 * - la traduction passe par la route d'origine `ai-translate`.
 *
 * Une « partie » dure au plus `partie_max_secondes`, comptées en temps audio.
 * La barre passe à l'or dans les 15 dernières secondes, au rouge à la limite :
 * la dictée finit alors la phrase en cours. Voir dssn/DICTEE.md.
 */
import { useBlockNoteEditor, useComponentsContext } from '@blocknote/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

import { APIError } from '@/api';
import { docAITranslate } from '@/docs/doc-editor/api/useDocAITranslate';
import { type Doc } from '@/docs/doc-management/types';

import { ConfigDictee, envoyerMorceau, useConfigDictee } from './api';
import { Enregistreur, MorceauAudio, RaisonFin } from './enregistreur';
import { ajouterTraductionsDictee } from './i18n';
import { placerSousLeCurseur } from './placement';
import { StyleDictee } from './styles';
import { useDicteeStore } from './useDicteeStore';

const ALERTE = 15;
const TOLERANCE = 5;
const BARRES = 64;
const CONTEXTE = 400;
const VERT = '#00853F';
const OR = '#E5BF00'; // or DSSN assombri pour rester lisible sur fond clair
const ROUGE = '#E31B23';

/**
 * Langues de sortie proposées (parmi les 15 langues de la traduction IA).
 * Limitées à celles que le modèle traduit de façon sûre : en wolof, il a pris
 * une phrase dictée pour une consigne et écrit une page HTML (20/12/2026).
 */
const CIBLES = [
  { code: 'en', libelle: 'English' },
  { code: 'es', libelle: 'Spanish' },
  { code: 'it', libelle: 'Italian' },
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

/**
 * La traduction de Docs attend du HTML (« Keep the same html structure ») :
 * l'éditeur lui envoie ses blocs en HTML. Du texte brut lui fait inventer une
 * page entière (constaté en wolof, espagnol, italien le 20/12/2026). Le texte
 * dicté est donc envoyé en paragraphe, et seul le texte de la réponse est
 * inséré (aucune balise n'entre dans le document).
 */
const versHtml = (texte: string) => {
  const p = document.createElement('p');
  p.textContent = texte;
  return p.outerHTML;
};

const depuisHtml = (html: string) =>
  (new DOMParser().parseFromString(html, 'text/html').body.textContent ?? '')
    .replace(/\s+/g, ' ')
    .trim();

const minutes = (s: number) =>
  `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export const DicteeDSSN = ({ doc }: { doc: Doc }) => {
  const editor = useBlockNoteEditor();
  const { i18n } = useTranslation();
  ajouterTraductionsDictee(i18n);
  const { ouvert, fermer, setDisponible } = useDicteeStore();
  const { data: config } = useConfigDictee();
  const [partie, setPartie] = useState(1);

  const disponible = !!(config?.active && doc.abilities?.ai_transform);
  useEffect(() => {
    setDisponible(disponible);
    return () => setDisponible(false);
  }, [disponible, setDisponible]);

  // Changer de document (ou quitter l'éditeur) ferme la dictée : elle ne doit
  // jamais redémarrer seule sur le document suivant.
  useEffect(() => {
    setPartie(1);
    return () => fermer();
  }, [doc.id, fermer]);

  if (!ouvert || !disponible || !config) {
    return null;
  }
  // Dans la racine de l'éditeur, comme le panneau « Upload / Embed » : les
  // styles BlockNote (.bn-mantine .bn-panel…) s'appliquent tels quels.
  const racine =
    editor.domElement?.closest<HTMLElement>('.bn-root') ?? document.body;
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
    racine,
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
  const Components = useComponentsContext();
  const { t } = useTranslation();
  const fermer = useDicteeStore((s) => s.fermer);
  const limite = config.partie_max_secondes;
  const langue = config.langues[0] ?? 'fr';

  const [etat, setEtat] = useState<Etat>('micro');
  const [message, setMessage] = useState('');
  const [apercu, setApercu] = useState('');
  const [enCours, setEnCours] = useState(0);
  const [reperes, setReperes] = useState<Repere[]>([]);
  const [onglet, setOnglet] = useState(t('Dictate'));
  const [langueCible, setLangueCible] = useState(CIBLES[0].code);
  const [bilan, setBilan] = useState({ morceaux: 0, duree: 0 });

  // Références lues par l'animation et les rappels (pas de rendu React par image).
  const etatRef = useRef<Etat>('micro');
  const cibleRef = useRef('');
  const monte = useRef(true);
  const capsuleRef = useRef<HTMLDivElement>(null);
  const suivre = useRef(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rempliRef = useRef<HTMLDivElement>(null);
  const teteRef = useRef<HTMLDivElement>(null);
  const tempsRef = useRef<HTMLSpanElement>(null);
  const detailRef = useRef<HTMLSpanElement>(null);
  const niveau = useRef(0);
  const niveaux = useRef<number[]>(Array.from({ length: BARRES }, () => 0.03));
  const enregistreur = useRef<Enregistreur | null>(null);
  const texte = useRef('');
  const resultats = useRef(new Map<number, string | null>());
  const prochain = useRef(0);
  const envoyes = useRef(0);
  const recus = useRef(0);
  const enregistrementFini = useRef(false);
  const finalise = useRef(false);
  const insertions = useRef(0);
  const annulee = useRef(false);
  const erreurs = useRef(0);

  const traduire = onglet === t('Dictate and translate');
  cibleRef.current = traduire ? langueCible : '';

  const changerEtat = useCallback((e: Etat) => {
    etatRef.current = e;
    if (monte.current) {
      setEtat(e);
    }
  }, []);

  const secondes = () => enregistreur.current?.secondes ?? 0;

  /**
   * Insère du texte au curseur. Si le curseur n'est pas dans un texte (image
   * sélectionnée…), un paragraphe est créé juste après. Renvoie faux si le
   * document n'est plus modifiable.
   */
  const inserer = useCallback(
    (morceau: string) => {
      if (!morceau) {
        return true;
      }
      if (!editor.isEditable) {
        return false;
      }
      const selection = editor.prosemirrorState.selection;
      const dansUnTexte =
        selection.$from.parent.isTextblock && !('node' in selection);
      if (!dansUnTexte) {
        const bloc = editor.getTextCursorPosition().block;
        const [nouveau] = editor.insertBlocks(
          [{ type: 'paragraph' }],
          bloc,
          'after',
        );
        editor.setTextCursorPosition(nouveau, 'end');
        insertions.current = 0;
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
      return true;
    },
    [editor],
  );

  const arreterDocumentFige = useCallback(() => {
    setMessage(
      t('The document can no longer be edited: the dictation was stopped.'),
    );
    changerEtat('erreur');
    enregistreur.current?.annuler();
  }, [changerEtat, t]);

  const finaliser = useCallback(async () => {
    if (
      finalise.current ||
      !enregistrementFini.current ||
      recus.current < envoyes.current
    ) {
      return;
    }
    finalise.current = true;
    setBilan({ morceaux: envoyes.current, duree: secondes() });
    if (etatRef.current === 'erreur') {
      return;
    }
    if (cibleRef.current && texte.current) {
      changerEtat('traduction');
      try {
        const { answer } = await docAITranslate({
          docId,
          text: versHtml(texte.current),
          language: cibleRef.current,
        });
        if (!monte.current) {
          return;
        }
        if (!inserer(depuisHtml(answer))) {
          arreterDocumentFige();
          return;
        }
        changerEtat('terminee');
      } catch {
        setMessage(
          t(
            'Translation is unavailable for now (AI usage limit?). The dictated text is shown above: “Insert as is” keeps it.',
          ),
        );
        changerEtat('erreur');
      }
      return;
    }
    if (erreurs.current > 0) {
      // Le message de l'erreur (quota, service…) reste affiché.
      changerEtat(texte.current ? 'terminee' : 'erreur');
      return;
    }
    if (annulee.current) {
      setMessage(t('Part cancelled: nothing more will be inserted.'));
    } else if (!texte.current && envoyes.current > 0) {
      setMessage(
        t(
          'No words were recognized (noise, music?): speak closer to the microphone.',
        ),
      );
    }
    changerEtat('terminee');
  }, [arreterDocumentFige, changerEtat, docId, inserer, t]);

  const verser = useCallback(() => {
    if (!monte.current) {
      return;
    }
    while (resultats.current.has(prochain.current)) {
      const recu = resultats.current.get(prochain.current);
      resultats.current.delete(prochain.current);
      prochain.current += 1;
      if (recu) {
        texte.current = `${texte.current} ${recu}`.trim();
        setApercu(texte.current);
        if (!cibleRef.current && !inserer(recu)) {
          arreterDocumentFige();
          return;
        }
      }
    }
    void finaliser();
  }, [arreterDocumentFige, finaliser, inserer]);

  const marquer = (index: number, etatRepere: Repere['etat']) =>
    setReperes((liste) =>
      liste.map((r, i) => (i === index ? { ...r, etat: etatRepere } : r)),
    );

  // Démarrage de l'enregistrement (une fois par partie).
  useEffect(() => {
    monte.current = true;
    const onMorceau = ({ index, wav }: MorceauAudio) => {
      if (enregistreur.current !== enr) {
        return;
      }
      envoyes.current += 1;
      setReperes((liste) => [...liste, { pos: enr.secondes, etat: 'envoi' }]);
      setEnCours((n) => n + 1);
      envoyerMorceau(docId, wav, langue, texte.current.slice(-CONTEXTE))
        .then((r) => {
          resultats.current.set(index, r.texte);
          marquer(index, 'ok');
        })
        .catch((erreur: unknown) => {
          resultats.current.set(index, null);
          erreurs.current += 1;
          marquer(index, 'erreur');
          const api = erreur instanceof APIError ? erreur : null;
          setMessage(
            api?.cause?.[0] ??
              (api && api.status >= 500
                ? t('The transcription service does not respond.')
                : t('A piece could not be transcribed.')),
          );
          if (api?.status === 429) {
            enr.arreter();
          }
        })
        .finally(() => {
          recus.current += 1;
          if (monte.current) {
            setEnCours((n) => n - 1);
          }
          verser();
        });
    };

    const enr = new Enregistreur({
      morceauMaxSecondes: config.morceau_max_secondes,
      partieMaxSecondes: limite,
      toleranceSecondes: TOLERANCE,
      onNiveau: (n) => {
        niveau.current = n;
      },
      onMorceau,
      onLimite: () => {
        if (enregistreur.current === enr) {
          changerEtat('fin-phrase');
        }
      },
      onFin: (raison: RaisonFin) => {
        if (enregistreur.current !== enr) {
          return;
        }
        enregistrementFini.current = true;
        if (raison === 'micro-perdu') {
          setMessage(
            t('The microphone was disconnected: the part was stopped.'),
          );
        } else if (
          !annulee.current &&
          etatRef.current !== 'erreur' &&
          !enr.aEntenduDeLaVoix &&
          envoyes.current === 0
        ) {
          setMessage(
            t(
              'No voice was heard: check the microphone (volume, mute), then try again.',
            ),
          );
        }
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
        if (enregistreur.current === enr && etatRef.current === 'micro') {
          changerEtat('ecoute');
        }
      })
      .catch((erreur: unknown) => {
        if (enregistreur.current !== enr) {
          return;
        }
        const nom = erreur instanceof Error ? erreur.name : '';
        setMessage(
          nom === 'NotAllowedError' || nom === 'SecurityError'
            ? t(
                'The microphone is not allowed: allow it in the browser (icon left of the address), then restart the dictation.',
              )
            : nom === 'NotFoundError' || nom === 'OverconstrainedError'
              ? t('No microphone was found on this computer.')
              : t('The microphone could not be started ({{reason}}).', {
                  reason: nom || String(erreur),
                }),
        );
        changerEtat('erreur');
        enr.annuler();
      });
    return () => {
      monte.current = false;
      enregistreur.current = null;
      enr.annuler();
    };
    // Une seule fois par partie (la capsule est recréée pour la suivante).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Animation : onde, barre de progression, chronomètre, placement.
  useEffect(() => {
    // Feuille de style qui écarte les blocs suivants pour faire de la place
    // à l'enregistreur (aucune modification du document lui-même).
    const espace = document.createElement('style');
    espace.dataset.dssn = 'dictee';
    document.head.appendChild(espace);
    let image = 0;
    let dernierPas = 0;
    const boucle = (maintenant: number) => {
      const s = secondes();
      const e = etatRef.current;
      const actif = e === 'ecoute' || e === 'fin-phrase';
      const couleur =
        e === 'terminee'
          ? VERT
          : s >= limite
            ? ROUGE
            : s >= limite - ALERTE
              ? OR
              : VERT;
      capsuleRef.current?.style.setProperty('--dssn-accent', couleur);
      if (capsuleRef.current) {
        placerSousLeCurseur(editor, {
          capsule: capsuleRef.current,
          espace,
          suivre,
        });
      }

      const p = Math.min(s / limite, 1) * 100;
      if (rempliRef.current && teteRef.current) {
        rempliRef.current.style.width = `${p}%`;
        teteRef.current.style.left = `${p}%`;
      }
      if (tempsRef.current) {
        tempsRef.current.innerHTML = `${minutes(s)} <small>/ ${minutes(limite)}</small>`;
      }
      if (detailRef.current && e === 'ecoute') {
        const reste = Math.ceil(limite - s);
        detailRef.current.textContent =
          reste <= ALERTE
            ? t('{{seconds}} s left', { seconds: reste })
            : niveau.current > 0.12
              ? t('listening…')
              : t('waiting for your voice');
      }

      // Onde : une barre toutes les 50 ms, lissée.
      if (maintenant - dernierPas > 50) {
        dernierPas = maintenant;
        const cible = actif ? Math.max(0.03, niveau.current) : 0.03;
        const liste = niveaux.current;
        liste.shift();
        liste.push(liste[liste.length - 1] * 0.35 + cible * 0.65);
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

  // Échap : annule la partie, ou ferme l'enregistreur. L'éditeur traite déjà
  // Échap (il l'empêche par défaut) : la touche est donc lue avant lui, et
  // laissée aux menus ouverts (menu « / », barre d'outils, fenêtres).
  useEffect(() => {
    const touche = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape' || menuOuvert()) {
        return;
      }
      const e = etatRef.current;
      if (e === 'ecoute' || e === 'fin-phrase' || e === 'micro') {
        annulee.current = true;
        enregistreur.current?.annuler();
      } else if (e === 'terminee' || e === 'erreur') {
        fermer();
      }
    };
    window.addEventListener('keydown', touche, true);
    return () => window.removeEventListener('keydown', touche, true);
  }, [fermer]);

  const enregistre =
    etat === 'micro' || etat === 'ecoute' || etat === 'fin-phrase';
  const fini = etat === 'terminee' || etat === 'erreur';
  const libelle: Record<Etat, string> = {
    micro: t('waiting for the microphone…'),
    ecoute: t('listening…'),
    'fin-phrase': t('limit reached · end of sentence…'),
    attente: t('last transcriptions…'),
    traduction: t('translating…'),
    terminee: annulee.current
      ? t('cancelled')
      : texte.current
        ? t('inserted ✓')
        : t('nothing inserted'),
    erreur: t('interrupted'),
  };
  const info: Record<Etat, string> = {
    micro: t('Allow the microphone if the browser asks.'),
    ecoute: traduire
      ? t('Speak normally: the part will be translated when you end it.')
      : t('Speak normally: the text arrives at each pause.'),
    'fin-phrase': t('Dictation stops at the next pause (5 s at most).'),
    attente: t('The last pieces are coming back…'),
    traduction: t('The AI is translating the part…'),
    terminee: t(
      'Pieces: {{count}} · {{duration}} of dictation · proofread before validating (Ctrl+Z to undo).',
      { count: bilan.morceaux, duration: minutes(bilan.duree) },
    ),
    erreur: '',
  };

  if (!Components) {
    return null;
  }

  const actions = (
    <div className="dssn-dictee__actions">
      {enregistre && (
        <Components.FilePanel.Button
          type="button"
          className="dssn-dictee__bouton"
          onClick={terminer}
        >
          {t('End the part')}
        </Components.FilePanel.Button>
      )}
      {etat === 'erreur' && traduire && texte.current && (
        <Components.FilePanel.Button
          type="button"
          className="dssn-dictee__bouton"
          onClick={() => {
            if (inserer(texte.current)) {
              setMessage('');
              changerEtat('terminee');
            } else {
              arreterDocumentFige();
            }
          }}
        >
          {t('Insert as is')}
        </Components.FilePanel.Button>
      )}
      {fini && (
        <>
          <Components.FilePanel.Button
            type="button"
            className="dssn-dictee__bouton dssn-dictee__bouton--principal"
            onClick={onContinuer}
          >
            {t('Continue — part {{part}}', { part: partie + 1 })}
          </Components.FilePanel.Button>
          <Components.FilePanel.Button
            type="button"
            className="dssn-dictee__bouton"
            onClick={fermer}
          >
            {t('Close')}
          </Components.FilePanel.Button>
        </>
      )}
    </div>
  );

  const pied = (
    <div className="dssn-dictee__sous">
      <span className={message ? 'erreur' : undefined}>
        {message || info[etat]}{' '}
        {(enCours > 0 || etat === 'traduction') && (
          <span className="dssn-dictee__miroir" />
        )}
      </span>
      <span>{enregistre ? t('Esc: cancel') : t('Esc: close')}</span>
    </div>
  );

  return (
    <div
      ref={capsuleRef}
      className="dssn-dictee"
      data-etat={etat}
      role="region"
      aria-label={t('Voice dictation')}
    >
      {/* Bloc gris : celui des blocs fichier de Docs (« Ajouter un audio »). */}
      <div className="dssn-dictee__bloc" data-file-block="">
        <div className="bn-file-block-content-wrapper">
          <div className="bn-add-file-button dssn-dictee__ligne">
            <div className="bn-add-file-button-icon dssn-dictee__micro">
              <IconeMicro />
            </div>
            <div className="bn-add-file-button-text dssn-dictee__etat">
              {t('Dictation · part {{part}}', { part: partie })} ·{' '}
              <span ref={detailRef} aria-live="polite">
                {libelle[etat]}
              </span>
            </div>
            <canvas ref={canvasRef} aria-hidden />
            <span ref={tempsRef} className="dssn-dictee__temps" />
            <div className="dssn-dictee__piste" aria-hidden>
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
        </div>
      </div>

      {/* Panneau : le FilePanel de BlockNote, comme « Upload / Embed ». */}
      <div className="dssn-dictee__panneau">
        <Components.FilePanel.Root
          className="bn-panel"
          defaultOpenTab={t('Dictate')}
          openTab={onglet}
          setOpenTab={(nom) => {
            if (enregistre) {
              setOnglet(nom);
            }
          }}
          loading={false}
          tabs={[
            {
              name: t('Dictate'),
              tabPanel: (
                <Components.FilePanel.TabPanel className="dssn-dictee__onglet">
                  {actions}
                  {pied}
                </Components.FilePanel.TabPanel>
              ),
            },
            {
              name: t('Dictate and translate'),
              tabPanel: (
                <Components.FilePanel.TabPanel className="dssn-dictee__onglet">
                  <label className="dssn-dictee__choix">
                    {t('Translate into')}
                    <select
                      value={langueCible}
                      disabled={!enregistre}
                      onChange={(ev) => setLangueCible(ev.target.value)}
                    >
                      {CIBLES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {t(c.libelle)}
                        </option>
                      ))}
                    </select>
                  </label>
                  {apercu && (
                    <div className="dssn-dictee__apercu">
                      {finDeTexte(apercu, 220)}
                    </div>
                  )}
                  {actions}
                  {pied}
                </Components.FilePanel.TabPanel>
              ),
            },
          ]}
        />
      </div>
    </div>
  );
};

/**
 * Un menu, un panneau ou une fenêtre de Docs est ouvert (menu « / », panneau
 * « Ajouter une image », barre de mise en forme…) : Échap lui revient.
 */
const menuOuvert = () =>
  Array.from(
    document.querySelectorAll(
      '.bn-suggestion-menu, .bn-grid-suggestion-menu, .bn-panel, .bn-formatting-toolbar, .bn-link-toolbar, .mantine-Menu-dropdown, .mantine-Popover-dropdown, [role="dialog"], [role="listbox"]',
    ),
  ).some((element) => !element.closest('.dssn-dictee'));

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

const IconeMicro = () => (
  <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
    <path
      fill="currentColor"
      d="M12 14a3 3 0 0 0 3-3V5a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2Z"
    />
  </svg>
);
