import { DefaultReactSuggestionItem } from '@blocknote/react';
import { t } from 'i18next';

import { useDicteeStore } from './useDicteeStore';

const IconeMicro = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="currentColor"
      d="M12 14a3 3 0 0 0 3-3V5a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2Z"
    />
  </svg>
);

/**
 * Entrée « Dictée vocale » du menu « / ». Lue à chaque frappe : elle
 * n'apparaît que si la dictée est disponible sur le document ouvert.
 */
export const getDicteeSlashMenuItems = (): DefaultReactSuggestionItem[] =>
  useDicteeStore.getState().disponible
    ? [
        {
          title: t('Voice dictation'),
          subtext: t('Dictate with the microphone, as is or translated'),
          aliases: ['dictee', 'dictée', 'micro', 'voix', 'dictation', 'audio'],
          group: t('Dictation'),
          icon: <IconeMicro />,
          onItemClick: () => useDicteeStore.getState().ouvrir(),
        },
      ]
    : [];
