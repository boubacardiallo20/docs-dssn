import { t } from 'i18next';

import { useDocStore } from '@/docs/doc-management/stores/useDocStore';

/** Titre courant du document ouvert (mis à jour quand on le renomme). */
export const titreDuDocument = () =>
  useDocStore.getState().currentDoc?.title || t('Untitled document');
