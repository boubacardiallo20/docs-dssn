/**
 * Appels d'API de la dictée, sur le modèle des appels d'origine
 * (useConfig, useDocAITranslate) : fetchAPI, APIError, errorCauses, react-query.
 */
import { useQuery } from '@tanstack/react-query';

import { APIError, errorCauses, fetchAPI } from '@/api';

export interface ConfigDictee {
  active: boolean;
  langues: string[];
  partie_max_secondes: number;
  morceau_max_secondes: number;
}

export interface ReponseDictee {
  texte: string;
  duree: number;
  quota: { heure: number; jour: number };
}

export const getConfigDictee = async (): Promise<ConfigDictee> => {
  const response = await fetchAPI('dssn/config/');
  if (!response.ok) {
    throw new APIError(
      'Failed to get the dictation config',
      await errorCauses(response),
    );
  }
  const corps = (await response.json()) as { dictee?: ConfigDictee };
  // Réponse inattendue : la dictée est absente, comme sans les ajouts DSSN.
  return corps?.dictee ?? DICTEE_ABSENTE;
};

const DICTEE_ABSENTE: ConfigDictee = {
  active: false,
  langues: [],
  partie_max_secondes: 0,
  morceau_max_secondes: 0,
};

export const KEY_CONFIG_DICTEE = 'dssn-config-dictee';

/**
 * Configuration de la dictée. Si le backend n'a pas les ajouts DSSN (404),
 * la dictée est simplement absente : Docs se comporte comme l'original.
 */
export function useConfigDictee() {
  return useQuery<ConfigDictee, APIError, ConfigDictee>({
    queryKey: [KEY_CONFIG_DICTEE],
    queryFn: getConfigDictee,
    staleTime: 1000 * 60 * 5,
    retry: false,
  });
}

export const envoyerMorceau = async (
  docId: string,
  wav: Blob,
  langue: string,
  contexte: string,
): Promise<ReponseDictee> => {
  const corps = new FormData();
  corps.append('audio', wav, 'morceau.wav');
  corps.append('langue', langue);
  if (contexte) {
    corps.append('contexte', contexte);
  }
  const response = await fetchAPI(`dssn/documents/${docId}/dictee/`, {
    method: 'POST',
    body: corps,
    withoutContentType: true,
  });
  if (!response.ok) {
    throw new APIError(
      'Failed to transcribe the dictation',
      await errorCauses(response),
    );
  }
  return (await response.json()) as ReponseDictee;
};
