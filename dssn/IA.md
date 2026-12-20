# L'IA dans Docs : ce qu'il faut savoir

Fiche à jour au 20/12/2026, pour Docs v6.2.0 + branche `dssn`. Elle
regroupe la configuration, les règles d'utilisation, les langues, la qualité
mesurée et le suivi.

## 1. Fonctionnement

- Docs **n'a pas d'IA intégrée** : il envoie le texte sélectionné à un
  fournisseur externe, avec une consigne (« traduis en … », « corrige… »).
- **Aucun fournisseur par défaut.** Deux types possibles :
  - une API **compatible OpenAI** (`OPENAI_SDK_BASE_URL`, `OPENAI_SDK_API_KEY`) ;
  - **Mistral** (`MISTRAL_SDK_BASE_URL`, `MISTRAL_SDK_API_KEY`), seulement
    en mode asynchrone (uvicorn).

  On ne peut pas configurer les deux en même temps.
- **Un seul modèle pour toutes les actions** (`AI_MODEL`) : traduire,
  reformuler, corriger, résumer. Pas de modèle par action ni par langue.
- **Actions disponibles** (bouton IA à la sélection d'un texte) :
  `ai-transform` (reformuler, corriger, résumer…) et `ai-translate`
  (traduire).
- **Deux interfaces :**

  | Interface | Licence | État |
  |---|---|---|
  | « legacy » (`AI_FEATURE_LEGACY_ENABLED`) | MIT | **active** |
  | BlockNote AI (`AI_FEATURE_BLOCKNOTE_ENABLED`) | **GPL** | désactivée |

  Activer celle de BlockNote impose de respecter la GPL.

Code : `src/backend/core/services/ai_services/legacy.py` (consignes envoyées
au modèle), `src/backend/core/api/viewsets.py` (points d'entrée).

### Les consignes (prompts) envoyées au modèle

La documentation officielle ne les donne pas : elles sont dans le code
(`AI_ACTIONS` et `AI_TRANSLATE`, `src/backend/core/services/ai_services/legacy.py`).

![Consignes envoyées à l'IA par Docs](images/prompts-ia.png)

Source de l'image : [images/prompts-ia.html](images/prompts-ia.html) (à
regénérer si les consignes changent après une mise à jour de Docs).

| Bouton (menu FR) | Action | Consigne exacte envoyée au modèle |
|---|---|---|
| Utiliser comme un prompt | `prompt` | Answer the prompt using markdown formatting for structure and emphasis. Return the content directly without wrapping it in code blocks or markdown delimiters. Preserve the language and markdown formatting. Do not provide any other information. Preserve the language. |
| Reformuler | `rephrase` | Rephrase the given markdown text, preserving language and markdown formatting. Do not provide any other information. Preserve the language. |
| Résumer | `summarize` | Summarize the markdown text, preserving language and markdown formatting. Do not provide any other information. Preserve the language. |
| Corriger | `correct` | Correct grammar and spelling of the markdown text, preserving language and markdown formatting. Do not provide any other information. Preserve the language. |
| Embellir | `beautify` | Add formatting to the text to make it more readable. Do not provide any other information. Preserve the language. |
| Emojifier | `emojify` | Add emojis to the important parts of the text. Do not provide any other information. Preserve the language. |
| Langue → … | `translate` | Keep the same html structure and formatting. Translate the content in the html to the specified language {language}. Check the translation for accuracy and make any necessary corrections. Do not provide any other information. Return the content directly without wrapping it in code blocks or markdown delimiters. |

- La consigne part comme message « système », le texte sélectionné comme
  message « utilisateur ».
- `{language}` est remplacé par le nom anglais de la langue choisie
  (« Wolof », « French »…).
- **Constats :** consignes en anglais, génériques, sans contexte
  administratif ni sénégalais. Rien sur le registre (vouvoiement, style
  administratif), l'orthographe officielle du wolof ou la terminologie
  administrative. C'est une cause probable des défauts mesurés en français →
  wolof (section 5).
- **Piste :** des consignes adaptées (ex. pour la traduction : « registre
  administratif, vouvoiement, orthographe officielle du wolof ») pourraient
  améliorer la qualité. Elles sont dans un fichier d'origine : à remplacer
  depuis `dssn_docs` sans le modifier, ou à proposer au projet officiel
  (consignes configurables). À tester avant.

## 2. Configuration actuelle (développement local)

Dans `env.d/development/common.local` (ignoré par git) :

```
AI_FEATURE_ENABLED=True
OPENAI_SDK_BASE_URL=https://albert.api.etalab.gouv.fr/v1
OPENAI_SDK_API_KEY=<clé>
AI_MODEL=gemma-4-31b-it
```

| Point | Valeur |
|---|---|
| Fournisseur | **Albert** (DINUM), API compatible OpenAI |
| Modèle | `gemma-4-31b-it` (Google Gemma 4, 31 milliards de paramètres) |
| Clé | celle de PACIA (`sites-pacia/.env`), **partagée** : quota commun aux deux projets |
| **Expiration de la clé** | **31/12/2026** : après cette date, l'IA ne marche plus (Docs et PACIA) |
| Renouvellement | générer une **nouvelle** clé : l'actuelle a été copiée dans une conversation |

Anciens noms encore acceptés : `AI_BASE_URL` et `AI_API_KEY` (renommés
`OPENAI_SDK_*`, voir `UPGRADE.md`).

**⚠️ Pour la production au Sénégal :** Albert est un service de
l'administration française, réservé à ses agents. Il faudra un autre
fournisseur (compatible OpenAI ou Mistral, éventuellement hébergé au
Sénégal). Voir [INFRA.md](INFRA.md), section 5.

**Pour changer de modèle ou de fournisseur :** modifier `common.local`, puis

```bash
docker compose up -d --force-recreate app-dev celery-dev && docker compose restart nginx
```

### Modèles disponibles sur Albert avec la clé actuelle

| Modèle | Alias Albert | Usage |
|---|---|---|
| `gemma-4-31b-it` | openweight-medium | texte, **choisi pour Docs** |
| `gpt-oss-120b` | openweight-large | texte ; raisonne longtemps (prévoir beaucoup de jetons) |
| `ministral-3-8b-instruct-2512` | openweight-small | texte, rapide ; inutilisable en wolof |
| `deepseek-v4-flash-0731` | openweight-code | code |
| `bge-m3`, `bge-reranker-v2-m3` | — | recherche (vecteurs, classement) |
| `whisper-large-v3` | openweight-audio | transcription audio |
| `lightonocr-3-4b` | openweight-ocr | lecture de documents scannés |

`albert-large` n'existe pas. La liste change : la consulter avec
`GET https://albert.api.etalab.gouv.fr/v1/models` et la clé.

## 3. Règles d'utilisation (limites)

Docs limite le nombre d'appels à l'IA. **Deux limites s'appliquent en même
temps :**

| Limite | Par minute | Par heure | Par jour |
|---|---|---|---|
| **Par utilisateur** (tous documents confondus) | **3** | 50 | 200 |
| **Par document** (tous utilisateurs confondus) | 5 | 100 | 500 |

- Elles s'appliquent à chaque action d'IA (traduire, reformuler, corriger,
  résumer).
- **Message quand on dépasse :** « Too many requests. Please wait 60
  seconds. » (erreur HTTP 429 renvoyée par Docs ; dans les journaux :
  `django.request WARNING Too Many Requests: …/ai-translate/`). Il faut
  attendre que la fenêtre se libère.
- Valeurs fixées dans le code : `AI_USER_RATE_THROTTLE_RATES` et
  `AI_DOCUMENT_RATE_THROTTLE_RATES` (`src/backend/impress/settings.py`),
  mécanisme dans `src/backend/core/api/throttling.py`. **Pas de variable
  d'environnement** pour les changer.
- Visibles sur la page admin **Paramètres de Docs › Réglages de
  l'instance**, section « Intelligence artificielle ».
- **Albert a ses propres quotas**, liés à la clé, que Docs n'affiche pas.
- Les appels de test passés par un compte comptent dans les quotas de ce
  compte.

**Pourquoi :** chaque appel coûte (quota Albert, facture d'un fournisseur)
et un seul utilisateur ou un script ne doit pas épuiser le quota de tous.

**Décision du 20/12/2026 :** on garde ces valeurs. Pour les changer plus
tard sans toucher aux fichiers d'origine : les redéfinir dans
`src/backend/dssn_docs/settings.py` (même principe que les langues), ou les
rendre réglables par variable d'environnement.

Autres limites de l'API (pas propres à l'IA) : 80 requêtes par minute et
par utilisateur sur les documents.

## 4. Langues de traduction

Le menu « Traduire » propose **15 langues** (décision du 20/12/2026, fichier
`src/backend/dssn_docs/langues.py`) :

| Code | Langue | Raison |
|---|---|---|
| `fr` | Français | langue officielle |
| `wo` | Wolof | langue nationale la plus parlée (ajoutée, absente de Django) |
| `ar` | Arabe | enseignement franco-arabe, courriers religieux, pays arabes, OCI |
| `en` | Anglais | Gambie, organisations internationales, bailleurs |
| `pt` | Portugais | Guinée-Bissau, Cap-Vert, Brésil |
| `es` | Espagnol | enseigné au Sénégal, Espagne |
| `ru` | Russe | Russie |
| `zh-hans` | Chinois simplifié | Chine |
| `de` | Allemand | Allemagne |
| `it` | Italien | Italie (diaspora) |
| `ja` | Japonais | Japon |
| `ko` | Coréen | Corée du Sud |
| `tr` | Turc | Turquie |
| `hi` | Hindi | Inde |
| `sw` | Swahili | langue de travail de l'Union africaine |

- Les 85 autres langues de Django sont **en commentaire** dans
  `langues.py`, à supprimer plus tard. Pour en réactiver une : la déplacer
  dans `LANGUES_CONSERVEES`.
- Docs ne demande pas la **langue de départ** : il traduit « vers » une
  langue. Pour comprendre un texte wolof : le sélectionner, puis
  « Traduire → Français ».
- Les langues de l'**interface** (menus) ne changent pas : français,
  anglais, allemand, néerlandais, espagnol.

## 5. Qualité mesurée

Tests du 20/12/2026 sur 9 phrases simples (détail dans
[PISTES.md](PISTES.md), section 2) :

| Sens | gemma-4-31b-it (Docs) | gpt-oss-120b | ministral-3-8b |
|---|---|---|---|
| Wolof → français | **9/9** | 4/9 | 0/9 |
| Français → wolof | **7/9** + 1 partiel | 3/9 | 0/9 |

- Wolof → français : fiable sur ces phrases, proverbe compris.
- Français → wolof : correct sur le quotidien ; **ne connaît pas les
  proverbes**, garde des mots français pour le vocabulaire administratif,
  perd le vouvoiement. **Relecture par un locuteur obligatoire.**
- Évaluation faite par l'assistant, à confirmer par un locuteur ; un vrai
  test demande des textes administratifs authentiques.

Arabe : traduction ✅ ; écriture dans l'éditeur ✅ ; export PDF ❌ (police
manquante) ; export Word ⚠️ (sens du paragraphe faux). Voir
[PISTES.md](PISTES.md), section 1.

## 6. Suivi et journaux

Pas de journal dédié à l'IA : tout passe par les journaux du backend.

```bash
cd /media/impact01/KINGSTON1/RESEARCH/DOCS_DSSN/docs
docker compose logs -f app-dev | grep -i -E "ai-|albert|Too Many"   # en direct
docker compose logs app-dev --since 2h | grep -i -E "ai-|albert"     # historique
```

| Ligne de journal | Signification |
|---|---|
| `POST …/ai-transform/ 200` ou `…/ai-translate/ 200` | demande d'IA réussie |
| `POST https://albert.api.etalab.gouv.fr/v1/chat/completions 200` | appel à Albert réussi |
| `…/ai-translate/ 429 Too Many Requests` | limite de Docs atteinte (section 3) |
| `…/ai-translate/ 400` + `is not a valid choice` | langue hors du menu |

Les journaux ne contiennent **ni le texte envoyé, ni la réponse, ni le
nombre de jetons**. Pour un suivi détaillé de chaque appel (texte, réponse,
durée, coût) : **Langfuse** (`LANGFUSE_SECRET_KEY`, `LANGFUSE_PUBLIC_KEY`,
`LANGFUSE_BASE_URL`). L'avertissement « Langfuse client initialized without
public_key » dans les journaux est normal tant que Langfuse n'est pas
configuré.

## 7. Pistes

- Modèle de traduction dédié au wolof (NLLB-200 et ses variantes
  affinées ; **licence non commerciale à vérifier**), derrière un petit
  service compatible OpenAI. Voir [PISTES.md](PISTES.md).
- Autres langues nationales (pulaar, sérère, diola, mandinka, soninké) : à
  tester avant de les ajouter au menu.
- Dictée vocale avec `whisper-large-v3` : fonctionne en développement (`/dict`), voir [DICTEE.md](DICTEE.md). Elle a ses propres quotas, en minutes d'audio.
- Fournisseur d'IA hébergé au Sénégal pour la production.
- Consignes adaptées au contexte administratif sénégalais (section 1).
- Nouvelles actions pour l'administration (style administratif, courrier,
  note de synthèse, procès-verbal, langage clair, vérification) et retrait
  d'« Emojifier » : plan détaillé dans [ACTIONS-IA.md](ACTIONS-IA.md).
