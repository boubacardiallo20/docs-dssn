import { Checkbox } from '@gouvfr-lasuite/ui-components';
import i18next, { t } from 'i18next';
import { useEffect } from 'react';

import { ajouterTraductionsPageDeGarde } from '../page-garde/i18n';
import { preparerSommaire } from '../sommaire/titres';

import { tailleGarde, useNumerotation } from './preparer';

const FORMATS = ['pdf', 'docx', 'odt'];

/**
 * Case « Numéroter les pages » de la fenêtre d'export. Cochée d'avance si le
 * document commence par une page de garde ; sinon l'export reste celui de Docs.
 */
export const CaseNumerotation = ({
  editeur,
  format,
  bloquee,
}: {
  editeur?: { document: readonly unknown[] };
  format: string;
  bloquee: boolean;
}) => {
  ajouterTraductionsPageDeGarde(i18next);
  const { active, regler } = useNumerotation();
  useEffect(() => {
    // Le sommaire vide est retiré à l'export : même document qu'à l'arrivée.
    regler(
      !!editeur && tailleGarde(preparerSommaire([...editeur.document])) > 0,
    );
    // Hors de cette fenêtre, aucun export n'est numéroté.
    return () => regler(false);
  }, [editeur, regler]);

  return FORMATS.includes(format) ? (
    <Checkbox
      label={t('Number the pages')}
      checked={active}
      disabled={bloquee}
      onChange={(ev) => regler(ev.target.checked)}
    />
  ) : null;
};
