import { createGlobalStyle } from 'styled-components';

/**
 * Styles propres à la dictée. Le bloc gris et le panneau prennent les styles
 * de Docs et de BlockNote (`[data-file-block] .bn-add-file-button`,
 * `.bn-mantine .bn-panel`) : ici, seulement l'onde, la barre de progression,
 * les états du micro et la mise en page. Couleurs d'état DSSN.
 */
export const StyleDictee = createGlobalStyle`
  .dssn-dictee {
    --dssn-vert: #00853F; --dssn-or: #E5BF00; --dssn-rouge: #E31B23;
    --dssn-accent: var(--dssn-vert);
    position: fixed; left: 0; top: 0; z-index: 5; visibility: hidden;
    animation: dssn-entree .28s cubic-bezier(.2, .8, .3, 1);
  }
  @keyframes dssn-entree {
    from { opacity: 0; transform: translateY(-6px); }
    to { opacity: 1; transform: translateY(0); }
  }

  /* --- Bloc (classes des blocs fichier de Docs) ------------------------ */
  .dssn-dictee .bn-file-block-content-wrapper { width: 100%; }
  .dssn-dictee__ligne { position: relative; overflow: hidden; min-height: 48px; }
  .dssn-dictee__micro { position: relative; flex: none; display: flex; }
  .dssn-dictee__micro svg { width: 24px; height: 24px; }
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
  .dssn-dictee canvas { flex: 1; height: 24px; min-width: 60px; display: block; }
  .dssn-dictee__temps { font-variant-numeric: tabular-nums; white-space: nowrap; color: var(--bn-colors-editor-text, #25252F); }
  .dssn-dictee__temps small { opacity: .6; font-size: 12px; }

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

  /* --- Panneau (FilePanel de BlockNote) ----------------------------------- */
  .dssn-dictee__panneau { width: min(500px, 100%); margin: 6px auto 0; }
  .dssn-dictee__panneau .bn-panel { width: 100%; }
  .dssn-dictee__onglet { align-items: stretch !important; }
  .dssn-dictee__actions { display: flex; gap: 8px; width: 100%; }
  .dssn-dictee__actions .dssn-dictee__bouton { flex: 1; }
  .dssn-dictee .dssn-dictee__bouton--principal,
  .dssn-dictee .dssn-dictee__bouton--principal:hover {
    background: var(--dssn-vert); border-color: var(--dssn-vert); color: #fff;
  }
  .dssn-dictee__choix {
    display: flex; align-items: center; gap: 8px; width: 100%; font-size: 12px;
    color: var(--bn-colors-side-menu, #7D797A);
  }
  .dssn-dictee__choix select {
    flex: 1; font: inherit; font-size: 13px; padding: 5px 8px; cursor: pointer;
    color: var(--bn-colors-menu-text); background: var(--bn-colors-menu-background);
    border: solid var(--bn-colors-border) 1px; border-radius: var(--bn-border-radius-small);
  }
  .dssn-dictee__choix select:disabled { opacity: .55; cursor: default; }
  .dssn-dictee__apercu {
    width: 100%; padding: 6px 8px; border-radius: var(--bn-border-radius-small);
    background: var(--bn-colors-hovered-background); font-size: 12.5px; line-height: 1.5;
  }
  .dssn-dictee__sous {
    display: flex; justify-content: space-between; gap: 12px; width: 100%;
    font-size: 11.5px; color: var(--bn-colors-side-menu, #7D797A);
  }
  .dssn-dictee__sous > span:last-child { flex: none; white-space: nowrap; }
  .dssn-dictee__sous .erreur { color: var(--dssn-rouge); }
  .dssn-dictee__miroir {
    display: inline-block; height: 10px; width: 80px; vertical-align: -1px; border-radius: 5px;
    background: linear-gradient(90deg, #ECECEC 0%, #FAFAFA 40%, #ECECEC 80%);
    background-size: 200% 100%; animation: dssn-miroir 1.1s linear infinite;
  }
  @keyframes dssn-miroir { to { background-position: -200% 0; } }

  @media (prefers-reduced-motion: reduce) {
    .dssn-dictee, .dssn-dictee__micro::after, .dssn-dictee__miroir, .dssn-dictee__repere { animation: none; }
  }
`;
