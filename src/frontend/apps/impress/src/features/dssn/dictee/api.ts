import { fetchAPI } from '@/api';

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

export class ErreurDictee extends Error {
  constructor(
    message: string,
    public statut: number,
  ) {
    super(message);
  }
}

let configEnCache: Promise<ConfigDictee | null> | null = null;

export const chargerConfigDictee = () => {
  if (!configEnCache) {
    configEnCache = fetchAPI('dssn/config/')
      .then(async (r) =>
        r.ok ? ((await r.json()) as { dictee: ConfigDictee }).dictee : null,
      )
      .catch(() => null);
  }
  return configEnCache;
};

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
  const reponse = await fetchAPI(`dssn/documents/${docId}/dictee/`, {
    method: 'POST',
    body: corps,
    withoutContentType: true,
  });
  if (!reponse.ok) {
    let message = 'Le morceau n’a pas pu être transcrit.';
    try {
      message =
        ((await reponse.json()) as { detail?: string }).detail || message;
    } catch {
      /* réponse non JSON */
    }
    throw new ErreurDictee(message, reponse.status);
  }
  return (await reponse.json()) as ReponseDictee;
};
