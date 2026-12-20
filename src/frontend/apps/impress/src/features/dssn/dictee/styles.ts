import { createGlobalStyle } from 'styled-components';

/**
 * Styles de l'enregistreur de dictée, calqués sur les blocs de fichier de
 * Docs : le bloc gris « Ajouter un audio » (.bn-add-file-button) et le
 * panneau blanc « Upload / Embed » (.bn-panel). Couleurs d'état DSSN.
 */
export const StyleDictee = createGlobalStyle`
  .dssn-dictee {
    --dssn-vert: #00853F; --dssn-or: #E5BF00; --dssn-rouge: #E31B23;
    --dssn-accent: var(--dssn-vert);
    --dssn-gris-fond: #F2F1EE; --dssn-gris-survol: #E1E1E1; --dssn-gris-texte: #7D797A;
    position: fixed; left: 0; top: 0; z-index: 5; visibility: hidden;
    font-family: inherit; color: #25252F;
    animation: dssn-entree .28s cubic-bezier(.2, .8, .3, 1);
  }
  @keyframes dssn-entree {
    from { opacity: 0; transform: translateY(-6px); }
    to { opacity: 1; transform: translateY(0); }
  }

  /* --- Bloc gris (comme « Ajouter un audio ») --------------------------- */
  .dssn-dictee__bloc {
    position: relative; display: flex; align-items: center; gap: 10px;
    min-height: 48px; padding: 12px; border-radius: 4px; overflow: hidden;
    background: var(--dssn-gris-fond); color: var(--dssn-gris-texte);
    font-size: 14.4px; transition: background .2s ease;
  }
  .dssn-dictee__bloc:hover { background: var(--dssn-gris-survol); }
  .dssn-dictee__micro { position: relative; display: flex; flex: none; color: var(--dssn-gris-texte); }
  .dssn-dictee[data-etat="ecoute"] .dssn-dictee__micro,
  .dssn-dictee[data-etat="fin-phrase"] .dssn-dictee__micro { color: var(--dssn-rouge); }
  .dssn-dictee[data-etat="ecoute"] .dssn-dictee__micro::after,
  .dssn-dictee[data-etat="fin-phrase"] .dssn-dictee__micro::after {
    content: ""; position: absolute; inset: -4px; border-radius: 50%;
    border: 2px solid var(--dssn-rouge); animation: dssn-onde 1.6s ease-out infinite;
  }
  @keyframes dssn-onde { from { transform: scale(.7); opacity: .6 } to { transform: scale(1.5); opacity: 0 } }
  .dssn-dictee[data-etat="terminee"] .dssn-dictee__micro { color: var(--dssn-vert); }

  .dssn-dictee__etat { white-space: nowrap; flex: none; }
  .dssn-dictee canvas { flex: 1; height: 24px; min-width: 80px; display: block; }
  .dssn-dictee__temps { font-variant-numeric: tabular-nums; white-space: nowrap; color: #25252F; }
  .dssn-dictee__temps small { color: var(--dssn-gris-texte); font-size: 12px; }

  /* Barre de progression : bas du bloc, couleurs DSSN. */
  .dssn-dictee__piste { position: absolute; left: 0; right: 0; bottom: 0; height: 3px; background: rgba(0,0,0,.06); }
  .dssn-dictee__rempli {
    position: absolute; left: 0; top: 0; bottom: 0; width: 0;
    background: linear-gradient(90deg, var(--dssn-vert), var(--dssn-accent));
  }
  .dssn-dictee__tete {
    position: absolute; top: 50%; left: 0; width: 9px; height: 9px; margin: -4.5px 0 0 -4.5px;
    border-radius: 50%; background: var(--dssn-accent); box-shadow: 0 0 8px 2px var(--dssn-accent);
  }
  .dssn-dictee[data-etat="terminee"] .dssn-dictee__tete { opacity: 0; transition: opacity .6s; }
  .dssn-dictee__repere {
    position: absolute; top: 0; bottom: 0; width: 2px; margin-left: -1px;
    background: rgba(0,0,0,.18); animation: dssn-repere .3s ease-out;
  }
  @keyframes dssn-repere { from { transform: scaleY(0); } to { transform: scaleY(1); } }
  .dssn-dictee__repere.ok { background: #fff; }
  .dssn-dictee__repere.erreur { background: var(--dssn-rouge); }

  /* --- Panneau blanc (comme « Upload / Embed ») -------------------------- */
  .dssn-dictee__panneau {
    width: min(500px, 100%); margin: 6px auto 0; padding: 8px 10px;
    background: #fff; border: 1px solid #EFEFEF; border-radius: 6px;
    box-shadow: 0 4px 12px 0 #CFCFCF; font-size: 13px;
  }
  .dssn-dictee__actions { display: flex; gap: 8px; align-items: center; }
  .dssn-dictee__choix {
    display: flex; align-items: center; gap: 6px; flex: 1; color: var(--dssn-gris-texte); font-size: 12px;
  }
  .dssn-dictee__choix select { flex: 1; }
  .dssn-dictee button, .dssn-dictee select {
    font: inherit; font-size: 13px; color: #25252F; cursor: pointer;
    background: #fff; border: 1px solid #DEDEDE; border-radius: 4px; padding: 6px 10px;
    transition: background .15s, border-color .15s, transform .1s;
  }
  .dssn-dictee button {
    display: inline-flex; align-items: center; justify-content: center; gap: 6px; font-weight: 600;
  }
  .dssn-dictee button:hover, .dssn-dictee select:hover { background: #F7F7F5; border-color: #CFCFCF; }
  .dssn-dictee button:active { transform: scale(.97); }
  .dssn-dictee button:focus-visible, .dssn-dictee select:focus-visible {
    outline: 2px solid var(--dssn-vert); outline-offset: 1px;
  }
  .dssn-dictee button.principal { flex: 1; background: var(--dssn-vert); border-color: var(--dssn-vert); color: #fff; }
  .dssn-dictee button.principal:hover { background: #00733A; }
  .dssn-dictee button:disabled, .dssn-dictee select:disabled { opacity: .55; cursor: default; }
  .dssn-dictee__icone { width: 12px; height: 12px; flex: none; }

  .dssn-dictee__apercu {
    margin-top: 8px; padding: 6px 8px; border-radius: 4px; background: var(--dssn-gris-fond);
    font-size: 12.5px; line-height: 1.5; color: #25252F;
  }
  .dssn-dictee__sous {
    display: flex; justify-content: space-between; gap: 12px; margin-top: 6px;
    font-size: 11.5px; color: var(--dssn-gris-texte);
  }
  .dssn-dictee__sous .erreur { color: var(--dssn-rouge); }
  .dssn-dictee__sous > span:last-child { flex: none; white-space: nowrap; }
  .dssn-dictee__miroir {
    display: inline-block; height: 10px; width: 80px; vertical-align: -1px; border-radius: 5px;
    background: linear-gradient(90deg, #ECECEC 0%, #FAFAFA 40%, #ECECEC 80%);
    background-size: 200% 100%; animation: dssn-miroir 1.1s linear infinite;
  }
  .dssn-dictee__miroir--large { flex: 1; height: 30px; border-radius: 4px; }
  @keyframes dssn-miroir { to { background-position: -200% 0; } }

  @media (prefers-reduced-motion: reduce) {
    .dssn-dictee, .dssn-dictee__micro::after, .dssn-dictee__miroir, .dssn-dictee__repere { animation: none; }
  }
`;
