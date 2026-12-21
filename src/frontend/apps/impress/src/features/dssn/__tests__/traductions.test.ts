import { createInstance } from 'i18next';
import { describe, expect, it } from 'vitest';

import { TRADUCTIONS } from '../page-garde/i18n';
import { ajouterTraductions } from '../traductions';

const instance = async (lng: string) => {
  const i18n = createInstance();
  await i18n.init({
    lng,
    fallbackLng: 'en',
    lowerCaseLng: true,
    nsSeparator: false,
    keySeparator: false,
    resources: { fr: { translation: { Export: 'Exporter' } } },
  });
  return i18n;
};

describe('traductions DSSN', () => {
  it.each([
    ['fr-fr', 'Numéroter les pages'],
    ['de-de', 'Seiten nummerieren'],
    ['nl-nl', 'Pagina’s nummeren'],
    ['es-es', 'Numerar las páginas'],
    ['en-us', 'Number the pages'],
  ])('suit la langue de l’interface : %s', async (langue, attendu) => {
    const i18n = await instance(langue);
    ajouterTraductions(i18n, TRADUCTIONS);
    expect(i18n.t('Number the pages')).toBe(attendu);
  });

  it('a les mêmes textes dans chaque langue', () => {
    const cles = Object.keys(TRADUCTIONS.fr).sort();
    for (const textes of Object.values(TRADUCTIONS)) {
      expect(Object.keys(textes).sort()).toEqual(cles);
    }
  });

  it('ajoute un texte nouveau sans toucher aux textes de Docs', async () => {
    const i18n = await instance('fr');
    ajouterTraductions(i18n, { fr: { A: 'un' } });
    ajouterTraductions(i18n, { fr: { A: 'un', B: 'deux', Export: 'X' } });
    expect([i18n.t('B'), i18n.t('Export')]).toEqual(['deux', 'Exporter']);
  });
});
