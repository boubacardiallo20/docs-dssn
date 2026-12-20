# Dictée vocale dans Docs

> Statut : **fonctionne en développement** (20/12/2026), **éteinte par défaut**, pas encore en production.
> Objectif : dicter un texte dans un document, d'abord **en français**, puis **dicter et obtenir le texte traduit automatiquement**.
> Méthode : tout développer et tester en développement, derrière un interrupteur, avant toute mise en production.

Voir aussi : [IA.md](IA.md) (fonctionnement de l'IA, limites d'usage), [ACTIONS-IA.md](ACTIONS-IA.md), [PISTES.md](PISTES.md), [MODIFS.md](MODIFS.md).

---

## 1. Ce que voit l'agent

| 1. Taper `/dict` dans le document | 2. Dicter : le texte arrive à chaque pause |
|---|---|
| ![menu](images/dictee-1-menu.png) | ![en cours](images/dictee-2-en-cours.png) |
| **3. Limite atteinte : rouge, « fin de phrase… »** | **4. Fin de partie : bilan, « Continuer »** |
| ![alerte](images/dictee-3-alerte.png) | ![fin](images/dictee-4-fin.png) |
| **5. Onglet « Dicter et traduire »** | **6. Même dessin que le bloc « Ajouter une image » de Docs** |
| ![traduction](images/dictee-5-traduction.png) | ![comme Docs](images/dictee-6-comme-docs.png) |

Captures faites avec une limite de partie ramenée à 40 s pour l'essai (2 min par défaut).

1. Dans le document, il tape `/dict` (ou `/micro`, `/voix`) et choisit **Dictée vocale**.
2. Le navigateur demande l'autorisation du micro, une seule fois.
3. Un **bloc d'enregistrement** apparaît **juste sous la ligne où le texte va s'écrire**. Il est dessiné comme le bloc « Ajouter un audio » de Docs : fond gris, icône, largeur du texte. Les paragraphes suivants s'écartent pour lui faire de la place.
   - Le bloc contient le micro (rouge et pulsant pendant l'écoute), l'état, l'**onde de la voix en direct**, le chronomètre `0:26 / 2:00` et la **barre de progression** :
     - **vert** pendant la partie ;
     - **or** dans les 15 dernières secondes (« encore 14 s ») ;
     - **rouge** à la limite : « fin de phrase… ». La dictée s'arrête alors à la prochaine pause, 5 s au plus, et ne coupe jamais au milieu d'une phrase.
   - Un **repère** apparaît sur la barre à chaque morceau envoyé. Il devient blanc quand son texte est revenu, rouge en cas d'échec.
   - Sous le bloc, un **panneau à onglets**, le même que « Télécharger / Intégrer » des blocs image et audio (composant `FilePanel` de BlockNote) :
     - **Dicter** : texte tel quel ;
     - **Dicter et traduire** : choix de la langue (anglais, espagnol, italien) et aperçu du texte reconnu ;
     - le bouton **Terminer la partie**.
4. **Texte tel quel** : chaque phrase est insérée au curseur environ 1 s après la pause. Le bloc descend avec le texte, et la page défile si besoin.
5. **Traduit** : le texte reconnu s'affiche dans le panneau pendant la dictée. À la fin de la partie, il est traduit **d'un seul bloc**, ce qui donne une meilleure traduction, puis inséré.
6. En fin de partie, le bilan s'affiche (« 6 morceaux · 0:44 de dictée · relisez avant de valider ») avec **Continuer — partie 2** et **Fermer**.
7. **Échap** annule la partie en cours ; le texte déjà inséré reste. Si un menu ou un panneau de Docs est ouvert (menu « / », panneau d'image…), Échap le ferme lui, sans toucher à la dictée. **Ctrl+Z** annule une insertion.
8. Le texte s'écrit **là où est le curseur** : si l'agent clique ailleurs dans le document pendant la dictée, la suite s'écrit à ce nouvel endroit, et l'enregistreur le suit.

Le bloc **ne fait pas partie du document**. Il n'est ni enregistré, ni visible des autres personnes qui éditent en même temps. Seul le texte inséré l'est.

---

## 2. Ce qui a été vérifié

### Albert (20/12/2026)

| Test | Résultat |
|---|---|
| `POST /v1/audio/transcriptions`, `whisper-large-v3`, `language=fr`, WAV ou WebM/Opus | ✅ HTTP 200 |
| Temps de réponse selon la durée du morceau | 5 s → 0,38 s · 10 s → 0,46 s · 20 s → 0,48 s · 30 s → 0,47–0,62 s · 60 s → 0,53–0,61 s |
| Morceau de silence pur | texte vide (pas de phrase inventée) |
| `POST /v1/audio/translations` (traduction audio de Whisper) | ❌ 404 : n'existe pas chez Albert |
| Documentation de l'API (`/openapi.json`) | une seule route audio, **pas de flux en continu** ; paramètres `file`, `model`, `language`, `prompt`, `response_format`, `temperature` |

Mesures faites un dimanche soir : sous forte charge, ce sera plus lent.

**Conséquence :** ce qui fait attendre l'utilisateur, ce n'est pas Albert, c'est le temps où l'on garde l'audio avant de l'envoyer. D'où le découpage aux pauses (§ 3).

### Dans Docs (20/12/2026, navigateur Chromium automatisé, faux micro)

- **Audio de test :** 70 s d'un article lu en français (Wikimedia Commons, « Fr-Niuafo'ou – article audio », CC BY-SA 4.0).
- **Limite d'une partie :** ramenée à 40 s pour l'essai.

| Essai | Résultat |
|---|---|
| Texte tel quel | ✅ 6 à 7 morceaux, tous HTTP 200, texte inséré au bon endroit entre deux paragraphes existants. Transcription très fidèle, ponctuation et guillemets compris |
| Limite de partie | ✅ or à 25 s, rouge à 40 s, arrêt à la pause suivante (0:44) |
| Traduit (anglais, espagnol, italien) | ✅ morceaux, puis **un seul** appel `ai-translate` (HTTP 200), texte traduit inséré |
| Phrase qui ressemble à une consigne (« Je veux bien que cette page parle de l'intelligence artificielle. ») | ✅ traduite telle quelle dans les 3 langues (voir § 9 : avant correction, l'IA écrivait une page HTML) |
| Tests automatiques du backend | ✅ 60 tests (`dssn_docs/tests/test_dictee.py`), 97 au total ; `ruff` et `pylint` (10/10) sans remarque |
| Tests automatiques du frontend | ✅ 19 tests vitest du découpage (`decoupeur.test.ts`) ; `tsc` et `eslint` sans erreur |

### Robustesse (20/12/2026, navigateur automatisé, faux micro)

Chaque essai crée un document, ouvre la dictée sous un paragraphe existant et rejoue un son préparé avec `ffmpeg` à partir de l'extrait ci-dessus.

**Sons**

| Son | Niveau moyen | Résultat |
|---|---|---|
| Voix normale, 25 s | −25 dBFS | ✅ 3 à 4 morceaux, texte fidèle inséré entre les deux paragraphes |
| Voix faible (−15 dB) | −40 dBFS | ✅ même texte |
| Voix très faible (−30 dB), micro loin | −55 dBFS | ✅ même texte : le seuil suit le bruit de fond |
| Voix + bruit rose | −25 dBFS | ✅ 5 morceaux, même texte |
| Voix saturée (×25, écrêtée) | −4 dBFS | ✅ texte correct ; pauses moins nettes, coupure forcée à 25 s |
| Parole continue sans pauses, 45 s | −24 dBFS | ✅ 2 morceaux (coupure forcée au moment le plus calme), rien de perdu |
| Un seul groupe de mots (1,8 s) | — | ✅ « et anciennement Good Hope Island, » |
| Silence | −91 dBFS | ✅ aucun envoi, message « Aucune voix entendue : vérifiez le micro » |
| Bruit seul (souffle + 50 Hz) | −32 dBFS | ✅ 1 envoi, rien d'inséré, message « Aucun mot reconnu (bruit, musique ?) » |
| Musique seule | −18 dBFS | ⚠️ Whisper invente parfois une phrase (« Merci. », « – Sous-titrage FR 2021 ») : filtrées ; d'autres peuvent passer. Ctrl+Z les retire |

**Comportements et pannes**

| Situation | Résultat |
|---|---|
| Terminer tout de suite, Continuer (partie 2), Fermer | ✅ |
| Échap pendant l'écoute | ✅ partie annulée, message clair, micro libéré |
| Échap pour fermer le menu « / » ou le panneau « Ajouter une image » pendant la dictée | ✅ seul le menu se ferme, la dictée continue |
| Micro refusé par le navigateur | ✅ « Le micro n'est pas autorisé : autorisez-le… » |
| Aucun micro | ✅ « Aucun micro n'a été trouvé sur cet ordinateur. » |
| Service de transcription en panne (502) | ✅ repères rouges, « Le service de transcription ne répond pas. », rien d'inséré |
| Coupure réseau | ✅ « Un morceau n'a pas pu être transcrit. » |
| Quota atteint (429) | ✅ message du serveur (« Quota de dictée atteint… ») et arrêt de l'écoute |
| Traduction en panne | ✅ message, bouton « Insérer tel quel » qui garde le texte dicté |
| Agent sans droit IA sur le document, dictée désactivée | ✅ pas d'entrée « Dictée vocale » dans le menu |
| Changer de document pendant la dictée | ✅ l'enregistreur disparaît, le micro est libéré, rien ne redémarre |
| Fin de partie (limite 40 s) | ✅ vert, or, rouge, arrêt à la pause suivante (0:44) |
| Dans tous les cas | ✅ micro libéré à la fin (piste `ended`), aucune erreur JavaScript |

Défauts trouvés par ces essais et corrigés :
- le panneau cachait le paragraphe suivant ;
- Échap n'annulait pas, car l'éditeur la traite déjà ;
- Échap sur le panneau d'image annulait la dictée ;
- les messages d'erreur étaient remplacés par un message générique ;
- « insérée ✓ » s'affichait alors que rien n'avait été reconnu.

Non essayé en automatique : document qui passe en lecture seule pendant la dictée (le code arrête la dictée avec un message), micro débranché en cours (idem).

**Reste à mesurer avec de vraies dictées :** 10 enregistrements au micro, en français parlé au Sénégal, avec noms propres et sigles (DGID, CNSS, noms de communes). Relever les erreurs dans un tableau ici.

---

## 3. Comment l'audio est envoyé : découpage aux pauses

Albert ne fait pas de flux en continu. Le navigateur envoie donc **des morceaux courts, coupés aux pauses de la voix** (`features/dssn/dictee/enregistreur.ts`) :

1. Le son du micro est capté brut (AudioWorklet), ramené à **16 kHz mono**, et analysé par **trames de 20 ms**.
2. Une trame « parle » si son niveau dépasse 3 fois le bruit de fond, qui est mesuré en continu (il descend vite, remonte lentement).
3. **Coupe** après **0,6 s de silence**, si le morceau contient au moins 0,4 s de voix. Une phrase donne en général un morceau, et un mot n'est jamais coupé en deux.
4. **Coupe forcée** avant 25 s (Whisper travaille par fenêtres de 30 s), au moment **le plus calme des 2 dernières secondes**.
5. **Rien n'est envoyé sans voix** : avant de parler, seules 0,3 s d'élan sont gardées.
6. Chaque morceau part en **WAV**, environ 32 Ko par seconde, **pendant que l'enregistrement continue**. Les réponses sont remises dans l'ordre avant insertion.
7. Avec chaque morceau, le navigateur envoie les **400 derniers caractères déjà transcrits** (champ `prompt` de Whisper) : l'orthographe reste cohérente d'un morceau à l'autre.

Pourquoi pas l'enregistreur standard du navigateur (MediaRecorder) : ses tranches ne sont pas lisibles seules, car seule la première contient l'en-tête du fichier.

Pourquoi pas la reconnaissance vocale intégrée aux navigateurs (Web Speech) : dans Chrome, l'audio part chez **Google** (souveraineté), Firefox ne la propose pas, et on ne choisit ni le modèle ni l'hébergement.

---

## 4. Parties de 2 minutes

Une dictée longue se fait **en plusieurs parties**. Chaque partie se relit tout de suite, une partie ratée ne fait perdre qu'elle, et chaque partie devient naturellement un paragraphe.

- **Durée maximale d'une partie :** 2 min (`DSSN_DICTEE_PARTIE_MAX_SECONDES`).
- **Pas de réglage avant de parler :** la barre **montre** le temps restant, elle ne sert pas à régler. Choisir une durée à l'avance serait une décision de plus, et on ne sait pas d'avance combien de temps on va parler.
- **Jamais coupé au milieu d'une phrase :** à la limite, la dictée attend la prochaine pause, 5 s au plus.
- **Continuer d'un clic :** « Continuer — partie 2 ».

La durée de 2 min est à confirmer lors de l'essai par des agents volontaires.

---

## 5. Quotas : en minutes d'audio, pas en nombre d'appels

Une minute de dictée, c'est 6 à 10 morceaux, donc 6 à 10 appels. La limite actuelle des actions d'IA (3 appels par minute, voir [IA.md](IA.md)) bloquerait la dictée. La dictée a donc **sa propre limite, comptée en minutes d'audio par agent** :

| Réglage | Défaut | Rôle |
|---|---|---|
| `DSSN_DICTEE_QUOTA_MINUTES_HEURE` | 30 | minutes d'audio par heure et par agent |
| `DSSN_DICTEE_QUOTA_MINUTES_JOUR` | 120 | minutes d'audio par jour et par agent |

- **Ce qui est compté :** seuls les morceaux réellement transcrits. Un silence ou un échec du fournisseur ne compte pas.
- **Quand le quota est atteint :** réponse **429** avec `Retry-After`. L'enregistrement s'arrête et le message s'affiche dans le panneau.
- **Où sont les compteurs :** dans le cache Django (Redis en production), avec des tranches d'une heure et d'un jour.
- **La dictée traduite** fait en plus **un** appel `ai-translate` en fin de partie. Celui-ci reste soumis aux limites de l'IA (3 par minute). Avec des parties de 2 min, on reste loin de la limite.

Valeurs à ajuster après l'essai.

---

## 6. Architecture

```
Navigateur — features/dssn/dictee/
  decoupeur.ts    : 16 kHz → trames 20 ms → coupe aux pauses → WAV (sans navigateur, testé)
  enregistreur.ts : micro (AudioWorklet) → découpeur ; libère le micro dans tous les cas
  DicteeDSSN.tsx  : bloc + panneau (classes et FilePanel de Docs), barre, onde, insertion
  api.ts          : fetchAPI, APIError, react-query, comme les appels d'origine
   │  POST multipart : audio (WAV), langue, contexte
   ▼
Backend Docs — dssn_docs/
  POST /api/v1.0/dssn/documents/<id>/dictee/
    connecté ? droit « IA » sur le document (même règle que les actions d'IA) ?
    WAV 16 bits mono ? ≤ 30 s ? ≤ 4 Mo ? langue autorisée ? quota ?
    silence → texte vide, sans appel au fournisseur
   └─► Albert /v1/audio/transcriptions (whisper-large-v3) → texte nettoyé
  GET  /api/v1.0/dssn/config/  → { dictee: { active, langues, partie_max_secondes, … } }
   ▼
Dictée traduite : en fin de partie, POST /api/v1.0/documents/<id>/ai-translate/ (route d'origine)
```

- **Rien n'est conservé :** ni l'audio, ni le texte côté serveur. Les journaux notent l'utilisateur, la durée et le nombre de caractères, **jamais le contenu**.
- **Phrases inventées par Whisper sur du bruit** (« Sous-titrage ST' 501 », « Merci d'avoir regardé »…) : elles sont retirées si elles constituent tout le texte d'un morceau. Une formule courte seule (« Merci. ») n'est retirée que si elle sort d'un morceau de 3 s ou plus : dite pour de vrai, elle est gardée.
- **Reprise du code de Docs :** contrôle des champs par un sérialiseur DRF, débit par agent par un `UserRateThrottle` (portée `dssn_dictee`), erreurs renvoyées en `{"detail": …}` ; côté navigateur, `fetchAPI`/`APIError`, `useQuery`, textes en anglais traduits par `addResourceBundle`, dessin par les classes des blocs fichier et le `FilePanel` de BlockNote.
- **Fournisseur :** le même que l'IA (`OPENAI_SDK_BASE_URL`, `OPENAI_SDK_API_KEY`). Pour changer d'hébergement, seule l'adresse change.

### Fichiers

| Partie | Fichier | Fichier d'origine modifié ? |
|---|---|---|
| Réglages | `src/backend/dssn_docs/settings.py` (`DSSN_DICTEE_*`, `ROOT_URLCONF`) | Non |
| Routes | `src/backend/dssn_docs/urls.py` (inclut `impress.urls`) | Non |
| Contrôles, quotas, transcription | `src/backend/dssn_docs/dictee.py`, `views.py` | Non |
| Contrôle des champs, débit | `src/backend/dssn_docs/serializers.py`, `throttling.py` | Non |
| Tests | `src/backend/dssn_docs/tests/test_dictee.py` (60 tests), `conftest.py` ; `features/dssn/dictee/__tests__/` (19 tests vitest) | Non |
| Enregistreur, bloc, menu | `src/frontend/apps/impress/src/features/dssn/dictee/` | Non (ajout) |
| Affichage dans l'éditeur | `features/docs/doc-editor/components/BlockNoteEditor.tsx` : 2 lignes `DSSN` | **Oui** ([MODIFS.md](MODIFS.md)) |
| Entrée du menu « / » | `features/docs/doc-editor/components/BlockNoteSuggestionMenu.tsx` : 2 lignes `DSSN` | **Oui** ([MODIFS.md](MODIFS.md)) |

L'entrée « Dictée vocale » n'apparaît que si le backend répond `active: true` **et** si l'agent a le droit IA sur le document. Sans les réglages DSSN, Docs se comporte exactement comme l'original.

### Réglages

| Variable | Défaut | Rôle |
|---|---|---|
| `DSSN_DICTEE_ENABLED` | `False` | interrupteur général |
| `DSSN_DICTEE_MODEL` | `whisper-large-v3` | modèle de transcription |
| `DSSN_DICTEE_LANGUES` | `fr` | langues que l'on peut dicter |
| `DSSN_DICTEE_MORCEAU_MAX_SECONDES` | 30 | durée max d'un morceau reçu |
| `DSSN_DICTEE_PARTIE_MAX_SECONDES` | 120 | durée d'une partie (barre de progression) |
| `DSSN_DICTEE_QUOTA_MINUTES_HEURE` / `_JOUR` | 30 / 120 | quotas par agent |
| `DSSN_DICTEE_THROTTLE_RATE` | `120/minute` | nombre d'envois par agent, silences compris (garde-fou) |

La dictée n'est active que si `DSSN_DICTEE_ENABLED`, `AI_FEATURE_ENABLED`, `OPENAI_SDK_BASE_URL` et `OPENAI_SDK_API_KEY` sont tous renseignés (un fournisseur Mistral seul ne suffit pas).

---

## 7. Essayer en développement

1. Dans `env.d/development/common.local` (non versionné), ajouter `DSSN_DICTEE_ENABLED=True` (fait le 20/12/2026).
2. `docker compose up -d app-dev`, puis `docker compose restart nginx`.
3. Ouvrir http://localhost:3000 avec **Chrome ou Firefox**, ouvrir un document et taper `/dict`.
4. Tests du backend : `bash dssn/bin/tests-dssn.sh`.

**Le micro n'est autorisé que sur `localhost` ou en `https://`.** Un serveur de test appelé en `http://` par son adresse IP refusera le micro. La préproduction doit avoir un certificat.

---

## 8. Avant la production

| Étape | Statut |
|---|---|
| 0. Vérifier Albert : transcription, formats, rapidité, routes | ✅ |
| 1. Endpoint backend, quotas, tests | ✅ |
| 2. Mesurer la qualité sur 10 vraies dictées au micro | 🔲 |
| 3. Enregistreur dans l'éditeur, français | ✅ (essai automatisé) |
| 4. Dictée traduite | ✅ (essai automatisé) |
| 5. Essai par quelques agents volontaires, en préproduction HTTPS | 🔲 |
| 6. Production : interrupteur allumé, fournisseur validé | 🔲 |

À faire aussi :
- **Message d'information avant la première dictée :** « l'enregistrement est envoyé à [fournisseur] pour être transcrit ; il n'est pas conservé ».
- **Taille des envois :** vérifier `client_max_body_size` côté Nginx et Ingress (4 Mo par morceau suffisent).
- **Traductions :** les textes de l'interface sont écrits en anglais et traduits en français (`i18n.ts`), comme dans Docs. Ajouter les autres langues au besoin.
- **Raccourci clavier** pour lancer la dictée sans passer par le menu « / » : à choisir sans conflit avec le navigateur.
- **Essai complet sur Firefox,** avec un vrai micro.

### Questions à trancher

1. **Où part la voix des agents ?** Albert est hébergé en France par l'État français. Pour l'administration sénégalaise, une transcription hébergée au Sénégal serait plus cohérente : Whisper est libre (licence MIT) et tourne sur un serveur avec GPU (voir [INFRA.md](INFRA.md)).
2. **Qui a le droit de dicter :** tous les agents, ou certains groupes ?
3. **Valeur des textes dictés pour les PV :** le texte dicté reste un brouillon, à relire et à valider.

---

## 9. Wolof et autres langues nationales

- `whisper-large-v3` **ne reconnaît pas le wolof**.
- **Dictée traduite en wolof : retirée le 20/12/2026.** Le mode traduit ne propose plus que l'**anglais, l'espagnol et l'italien** (`CIBLES` dans `DicteeDSSN.tsx`). L'action « Traduire » de Docs garde le wolof.
- **Ce qui s'était passé :** lors d'un essai réel en wolof, la phrase dictée « Je veux bien que cette page parle de l'intelligence artificielle. » a donné une page HTML entière au lieu d'une traduction. Cause : la consigne de traduction de Docs demande de « garder la même structure HTML », car l'éditeur envoie ses blocs en HTML ; la dictée envoyait du texte brut. Vérifié directement auprès d'Albert : en texte brut, l'espagnol et l'italien inventaient aussi une page ; en `<p>…</p>`, la traduction est juste dans les trois langues.
- **Correction :** la dictée envoie désormais son texte en paragraphe HTML, comme l'éditeur, et n'insère que le texte de la réponse (jamais de balises).
- Le wolof pourrait être réessayé avec cette correction, après mesure de la qualité.
- **Dicter en wolof** demandera un autre modèle de reconnaissance, hébergé à part. Pistes à étudier : les modèles multilingues de Meta (MMS, licence non commerciale à vérifier) et des versions de Whisper adaptées au wolof par la communauté. Pour chacune, mesurer la qualité et noter la licence. Ensuite, il suffira d'ajouter `wo` à `DSSN_DICTEE_LANGUES` et de pointer vers ce modèle.
- Même question pour le **pulaar**, le **sérère**, etc.
