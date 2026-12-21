import { readFileSync } from 'fs';
import { join } from 'path';

import { describe, expect, it } from 'vitest';

import { tokens } from '@/cunningham/cunningham-tokens';

import { couleursDSSN } from '../couleurs';

const { dssn, dsfr } = tokens.themes;
const couleurs = dssn.globals.colors as Record<string, string>;

const luminance = (hex: string) => {
  const plein = hex.length === 4 ? hex.replace(/[^#]/g, '$&$&') : hex;
  const [r, v, b] = [1, 3, 5]
    .map((i) => parseInt(plein.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * v + 0.0722 * b;
};
const contraste = (a: string, b: string) => {
  const [clair, sombre] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (clair + 0.05) / (sombre + 0.05);
};

/** Valeurs des jetons d'un thème, dans la feuille de style générée. */
const css = readFileSync(
  join(process.cwd(), 'src/cunningham/cunningham-tokens.css'),
  'utf8',
);
const jetons = (selecteur: string) => {
  const debut = css.indexOf(`${selecteur} {`);
  const bloc = css.slice(debut, css.indexOf('\n}', debut));
  return Object.fromEntries(
    Array.from(bloc.matchAll(/(--c--[\w-]+):([^;]+);/g), ([, cle, valeur]) => [
      cle,
      valeur.replace(/\s+/g, ''),
    ]),
  );
};

describe('thème dssn', () => {
  it('les jetons générés sont à jour (sinon : voir dssn/THEME.md)', () => {
    expect(couleurs).toMatchObject(couleursDSSN);
  });

  it('a les mêmes jetons que le thème DSFR de Docs', () => {
    const cles = (objet: object): string[] =>
      Object.entries(objet).flatMap(([cle, valeur]) =>
        typeof valeur === 'object' && valeur !== null
          ? cles(valeur as object).map((sous) => `${cle}.${sous}`)
          : [cle],
      );
    expect(cles(dssn).sort()).toEqual(cles(dsfr).sort());
  });

  it.each([
    ['gray-000', 'brand-550'], // bouton
    ['gray-000', 'brand-650'], // bouton survolé
    ['brand-550', 'brand-050'],
    ['brand-600', 'brand-100'],
    ['gray-550', 'gray-050'],
    ['gray-850', 'gray-100'],
    ['gray-000', 'error-550'],
    ['gray-000', 'success-550'],
    ['gray-000', 'warning-550'],
    ['gray-000', 'info-550'],
  ])('%s se lit sur %s', (texte, fond) => {
    expect(contraste(couleurs[texte], couleurs[fond])).toBeGreaterThanOrEqual(
      4.5,
    );
  });

  it('va du clair au foncé sans retour', () => {
    for (const famille of ['brand', 'gray', 'success', 'error', 'info']) {
      const suite = Object.keys(couleurs)
        .filter((cle) => new RegExp(`^${famille}-\\d+$`).test(cle))
        .sort((a, b) => Number(a.split('-')[1]) - Number(b.split('-')[1]))
        .map((cle) => luminance(couleurs[cle]));
      expect(suite).toEqual([...suite].sort((a, b) => b - a));
    }
  });

  it('se lit au moins aussi bien que Docs partout', () => {
    const PREFIXE = '--c--contextuals--';
    const origine = jetons(':root');
    const senegal = { ...origine, ...jetons('.cunningham-theme--dssn') };
    const couleur = (theme: Record<string, string>, cle: string) => {
      let valeur = theme[cle];
      while (valeur?.startsWith('var(')) {
        valeur = theme[valeur.slice(4, -1)];
      }
      return /^#([0-9a-f]{3}){1,2}$/i.test(valeur) ? valeur : undefined;
    };
    const cles = Object.keys(senegal);
    const textes = cles.filter((c) =>
      c.startsWith(`${PREFIXE}content--semantic--`),
    );
    const fonds = cles.filter((c) =>
      /^--c--contextuals--background--(surface|semantic)--/.test(c),
    );

    let paires = 0;
    const moinsLisibles = textes.flatMap((texte) =>
      fonds.flatMap((fond) => {
        const [, famille] = texte.slice(PREFIXE.length).split('content--');
        const [, nom] = famille.split('--');
        const surCouleur = texte.includes('--on-');
        const memeFamille =
          fond.includes(`semantic--${nom}--`) &&
          surCouleur === fond.includes('--primary');
        if (!memeFamille && (surCouleur || !fond.includes('--surface--'))) {
          return [];
        }
        const [t, f, t0, f0] = [
          couleur(senegal, texte),
          couleur(senegal, fond),
          couleur(origine, texte),
          couleur(origine, fond),
        ];
        if (!t || !f || !t0 || !f0) {
          return [];
        }
        paires++;
        const ici = contraste(t, f);
        // Moins contrasté que 4,5 et que Docs : à corriger.
        return ici < 4.5 && ici < contraste(t0, f0) - 0.05
          ? [`${texte} sur ${fond} : ${ici.toFixed(2)}`]
          : [];
      }),
    );
    expect(paires).toBeGreaterThan(50);
    expect(moinsLisibles).toEqual([]);
  });
});
