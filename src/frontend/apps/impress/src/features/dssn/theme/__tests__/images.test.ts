import { readFileSync } from 'fs';
import { join } from 'path';

import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { useCunninghamTheme } from '@/cunningham';

import { useImageDSSN } from '../images';

const lire = (chemin: string) =>
  readFileSync(join(process.cwd(), chemin), 'utf8');
const icone = (nom: string) => lire(`src/assets/icons/ui-kit/${nom}`);

afterEach(() => act(() => useCunninghamTheme.getState().setTheme('default')));

describe('images du thème dssn', () => {
  it('ne remplace les images de Docs que dans le thème dssn', () => {
    const { result } = renderHook(() => useImageDSSN('iconeAnimee', 'docs'));
    expect(result.current).toBe('docs');
    act(() => useCunninghamTheme.getState().setTheme('dssn'));
    expect(result.current).toBe('/assets/dssn/Docs-lottie.json');
  });

  // icones.css vise ces couleurs et cette taille : si Docs redessine ses
  // icônes, la feuille de style est à revoir.
  it.each(['Docs.svg', 'Subdocs.svg'])('%s a les couleurs attendues', (nom) => {
    const svg = icone(nom);
    expect(svg).toContain('viewBox="0 0 40 40"');
    expect(svg).toMatch(/fill="#3677CC"/i);
    const couleurs = svg.match(/#[0-9a-f]{6}/gi)!.map((c) => c.toUpperCase());
    expect([...new Set(couleurs)].sort()).toEqual(
      nom === 'Docs.svg'
        ? ['#3677CC', '#F6F8F9']
        : ['#3677CC', '#6A6AF4', '#F6F8F9'],
    );
  });

  it('l’icône des sous-documents est celle que vise icones.css', () => {
    const arbre = 'src/features/docs/doc-tree';
    expect(lire(`${arbre}/assets/sub-page-logo.svg`)).toMatch(
      /viewBox="0 0 16 16"[\s\S]*fill="currentColor"/,
    );
    expect(lire(`${arbre}/components/DocSubPageItem.tsx`)).toContain(
      'color="var(--c--contextuals--content--semantic--info--tertiary)"',
    );
  });

  it('les images dssn suivent celles de Docs, sans violet', () => {
    // Même dessin : seule la couleur change. Si Docs change son logo, refaire
    // les images (voir dssn/THEME.md).
    const sansCouleur = (svg: string) => svg.replace(/#[0-9a-f]{6}/gi, '');
    const logo = lire('public/assets/dssn/icon-docs.svg');
    expect(sansCouleur(logo)).toBe(
      sansCouleur(lire('public/assets/icon-docs.svg')),
    );
    expect(logo).not.toMatch(/#4747a3/i);

    const formes = (texte: string) =>
      JSON.stringify(JSON.parse(texte), (cle, valeur: unknown) =>
        cle === 'c' ? undefined : valeur,
      );
    expect(formes(lire('public/assets/dssn/Docs-lottie.json'))).toBe(
      formes(lire('public/assets/Docs-lottie.json')),
    );
  });
});
