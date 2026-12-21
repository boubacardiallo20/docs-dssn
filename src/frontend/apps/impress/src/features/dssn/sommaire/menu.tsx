import { insertOrUpdateBlockForSlashMenu } from '@blocknote/core/extensions';
import { DefaultReactSuggestionItem } from '@blocknote/react';
import i18next, { t } from 'i18next';

import { ajouterTraductionsPageDeGarde } from '../page-garde/i18n';

import { TYPE_SOMMAIRE } from './titres';

const Icone = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="currentColor"
      d="M4 5h12v2H4V5Zm0 4h12v2H4V9Zm0 4h12v2H4v-2Zm0 4h12v2H4v-2ZM18 5h2v2h-2V5Zm0 4h2v2h-2V9Zm0 4h2v2h-2v-2Zm0 4h2v2h-2v-2Z"
    />
  </svg>
);

/** Entrée « Sommaire » du menu « / », dans le groupe des modèles officiels. */
export const getSommaireSlashMenuItems = (
  editor: unknown,
): DefaultReactSuggestionItem[] => {
  ajouterTraductionsPageDeGarde(i18next);
  return [
    {
      title: t('Summary of the document'),
      subtext: t('List of the headings, always up to date'),
      aliases: [
        'sommaire',
        'table des matieres',
        'table des matières',
        'toc',
        'titres',
        'summary',
      ],
      group: t('Official templates'),
      icon: <Icone />,
      onItemClick: () => {
        insertOrUpdateBlockForSlashMenu(
          editor as Parameters<typeof insertOrUpdateBlockForSlashMenu>[0],
          { type: TYPE_SOMMAIRE },
        );
      },
    },
  ];
};
