import { i18n as I18n } from 'i18next';

/** Texte anglais du code → traduction. */
export type Textes = Record<string, string>;

/**
 * Ajoute des traductions à celles de Docs, avec le mécanisme qu'il utilise
 * pour ses traductions personnalisées (useCustomTranslations). Celles déjà
 * définies sont gardées. On regarde ce qui manque vraiment, et non un simple
 * « déjà fait » : un onglet resté ouvert pendant une mise à jour afficherait
 * sinon les textes nouveaux en anglais.
 */
export const ajouterTraductions = (
  i18n: I18n,
  traductions: Record<string, Textes>,
) => {
  if (!i18n.addResourceBundle || !i18n.getResourceBundle) {
    return;
  }
  for (const [langue, textes] of Object.entries(traductions)) {
    const connus = (i18n.getResourceBundle(langue, 'translation') ??
      {}) as Textes;
    if (Object.keys(textes).some((cle) => !(cle in connus))) {
      i18n.addResourceBundle(langue, 'translation', textes, true, false);
    }
  }
};
