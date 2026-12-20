# Dictée vocale dans Docs

> Statut : **étude, à démarrer** (20/12/2026).
> Objectif : dicter un texte dans un document, d'abord **en français**, puis **dicter et obtenir le texte traduit automatiquement**.
> Méthode : tout développer et tester en développement, derrière un interrupteur **éteint par défaut**, avant toute mise en production.

Voir aussi : [IA.md](IA.md) (fonctionnement de l'IA, limites d'usage), [ACTIONS-IA.md](ACTIONS-IA.md), [PISTES.md](PISTES.md).

---

## 1. Ce qui a été vérifié (20/12/2026)

Les tests ont été faits directement sur l'API Albert, avec la clé de développement. Docs n'a pas encore été modifié.

| Test | Résultat |
|---|---|
| `POST /v1/audio/transcriptions`, modèle `whisper-large-v3`, `language=fr`, fichier WAV | ✅ HTTP 200 en 0,4 s, texte « Bonjour. Paris. » |
| Même appel avec un fichier **WebM/Opus**, le format que produit l'enregistreur d'un navigateur | ✅ accepté, même texte |
| Enregistrement d'environ 40 s (deux mots répétés en boucle) | ✅ HTTP 200 en 0,6 s. ⚠️ Whisper n'a gardé que 2 répétitions sur 15 : c'est un défaut connu sur du contenu répétitif, à vérifier sur de vraies dictées |
| `POST /v1/audio/translations` (traduction audio directe de Whisper) | ❌ **404** : Albert ne propose pas cette route |

Les échantillons de test viennent de Wikimedia Commons (`Fr-bonjour.ogg`, `Fr-Paris.ogg`). Ils sont trop courts pour juger la qualité : il faudra **enregistrer de vraies dictées** de 30 s à 2 min (procès-verbal, courrier, noms propres sénégalais).

### Conséquences

1. La **transcription en français** est disponible et rapide.
2. La **traduction** passe par une seconde étape : le texte transcrit est envoyé au modèle de langage (`gemma-4-31b-it`), avec la même consigne que le menu « Traduire » existant. De toute façon, la traduction audio de Whisper ne sait produire que de l'**anglais**.
3. **Wolof** : Whisper ne fait pas partie des modèles qui reconnaissent le wolof. Une dictée en wolof demandera un autre modèle (voir § 6).

---

## 2. Ce que verrait l'agent

1. Dans l'éditeur, il tape `/dictée` (menu « / ») ou clique sur un bouton 🎤.
2. Le navigateur demande l'autorisation d'utiliser le micro, une seule fois.
3. Un petit panneau s'ouvre avec ⏺ Enregistrer / ⏹ Arrêter, un chronomètre et la limite (par exemple 5 min).
4. Il choisit : **« Insérer le texte »**, ou **« Insérer traduit en… »** avec une langue de la liste des 15 langues DSSN.
5. Le texte apparaît à l'endroit du curseur. En mode traduit, on peut aussi garder l'original en dessous.
6. Le texte reste modifiable comme le reste du document : il faut toujours relire.

---

## 3. Architecture

```
Navigateur (MediaRecorder, WebM/Opus)
   │  POST multipart : audio + langue parlée + langue cible (facultative)
   ▼
Backend Docs ── nouvel endpoint dans l'application dssn_docs
   │  vérifie : connecté, droit d'édition sur le document, IA autorisée,
   │            limites d'usage, taille et durée max
   ├─► Albert /v1/audio/transcriptions (whisper-large-v3)  → texte
   └─► (si langue cible) Albert /v1/chat/completions (AI_MODEL) avec la consigne AI_TRANSLATE → texte traduit
   ▼
Réponse JSON { "texte": "...", "traduction": "..." }  → insertion dans l'éditeur
```

**Aucun fichier audio n'est conservé.** Il reste en mémoire le temps de l'appel, puis il est oublié : pas de MinIO, pas de base de données, et pas de contenu dans les journaux.

### Pourquoi ne pas utiliser la reconnaissance vocale intégrée aux navigateurs

L'API Web Speech existe, mais :
- dans Chrome, l'audio est envoyé aux serveurs de **Google** : c'est un problème de souveraineté pour l'administration ;
- **Firefox** ne la propose pas ;
- elle ne permet pas de choisir le modèle ni de passer à un hébergement au Sénégal.

On passe donc par le backend Docs, qui garde le contrôle du fournisseur.

---

## 4. Ce que ça touche, dans l'esprit « ajouter plutôt que modifier »

| Partie | Où | Fichier d'origine modifié ? |
|---|---|---|
| Endpoint `dictee` (transcription + traduction) | nouveau code dans `src/backend/dssn_docs/` (vue, serializer, tests) | Non |
| Déclaration de l'URL | `ROOT_URLCONF = "dssn_docs.urls"` dans `dssn_docs/settings.py`, qui inclut `impress.urls` puis ajoute la route DSSN | Non |
| Interrupteur | réglage `DSSN_DICTEE_ENABLED`, `False` par défaut, mis à `True` seulement dans `env.d/development/common.local` | Non |
| Composant 🎤 (enregistrement + panneau) | nouveau dossier, par exemple `src/frontend/apps/impress/src/features/dssn/dictee/` | Non (ajout) |
| Entrée `/dictée` dans le menu « / » | `features/docs/doc-editor/components/BlockNoteSuggestionMenu.tsx` : **1 ligne** à côté de `getAISlashMenuItems` | **Oui**, à noter dans `MODIFS.md` |
| Bouton 🎤 dans la barre d'outils (facultatif) | `BlockNoteToolBar/BlockNoteToolbar.tsx` : **1 ligne** à côté de `AIGroupButton` | **Oui**, à noter dans `MODIFS.md` |
| Savoir si la dictée est active côté interface | petit endpoint `dssn_docs` (`/api/v1.0/dssn/config/`), sans toucher à la config d'origine | Non |

Au total, **une ou deux lignes** dans des fichiers d'origine, très localisées. En cas de conflit lors d'une mise à jour, `bin/maj-upstream.sh` les signalera.

---

## 5. Du développement à la production

### Étapes proposées

| Étape | Contenu | Où on teste |
|---|---|---|
| 0 | Vérifier Albert : transcription FR, WebM, route de traduction | ✅ fait (§ 1) |
| 1 | **Endpoint backend** + tests automatiques, avec Albert simulé : droits, limites, taille, interrupteur éteint → 404 | `bin/tests-dssn.sh` |
| 2 | **Mesurer la qualité** : 10 vraies dictées en français (PV, courrier, noms propres, sigles comme DGID ou CNSS), taux d'erreur relevé dans un tableau | script dans `dssn/bin/`, résultats ici |
| 3 | **Interface** : 🎤 + panneau + insertion, en français uniquement | navigateur, `http://localhost:3000` |
| 4 | **Dictée traduite** : choix de la langue cible, chaînage transcription → traduction | navigateur + tests |
| 5 | Recette par quelques agents volontaires sur un serveur de préproduction | préprod |
| 6 | Production : interrupteur allumé, fournisseur validé (§ 7) | prod |

### Garde-fous à prévoir dès l'étape 1

- **Interrupteur éteint par défaut** : si rien n'est configuré, la fonction n'existe pas, ni bouton ni route.
- **Limites d'usage** : réutiliser celles de l'IA (3 par minute, 50 par heure, 200 par jour et par utilisateur ; voir [IA.md](IA.md)). Une dictée traduite compte pour **deux** appels au fournisseur.
- **Taille et durée maximales** : par exemple 5 min ou 10 Mo. Il faut ajuster aussi `client_max_body_size` côté Nginx et Ingress.
- **Droit d'édition** sur le document exigé, comme pour les autres actions d'IA.
- **Journaux** : noter l'appel (utilisateur, durée, modèle, réussite), jamais le contenu.
- **Information de l'utilisateur** : un court message avant la première dictée, du type « l'enregistrement est envoyé à [fournisseur] pour être transcrit ; il n'est pas conservé ».

### Point d'attention en production : HTTPS obligatoire

Les navigateurs n'autorisent le micro que sur une page **sécurisée** (`https://`), sauf sur `localhost`. En développement tout marche, mais un serveur de test accessible en `http://` par son adresse IP refusera le micro. La préproduction doit donc avoir un certificat.

---

## 6. Wolof et autres langues nationales

- `whisper-large-v3` ne reconnaît **pas le wolof**. On peut dicter en français et obtenir le texte **traduit en wolof** : c'est la traduction de l'étape 4, dont la qualité a été mesurée dans [PISTES.md](PISTES.md) (gemma 7/9 de français vers wolof).
- Pour **dicter en wolof**, il faudra un autre modèle de reconnaissance, hébergé à part (Albert ne le propose pas). Pistes à étudier : les modèles multilingues de Meta (MMS, licence non commerciale à vérifier) et des versions de Whisper adaptées au wolof par la communauté. Pour chacune, il faudra mesurer la qualité et noter la licence.
- Même question pour le **pulaar**, le **sérère**, etc.

---

## 7. Questions à trancher avant la production

1. **Où part la voix des agents ?** Albert est hébergé en France par l'État français. Pour l'administration sénégalaise, une transcription hébergée au Sénégal (Whisper est libre, licence MIT, et peut tourner sur un serveur avec GPU) serait plus cohérente. L'endpoint est écrit pour que seule l'adresse du fournisseur change (`OPENAI_SDK_BASE_URL`).
2. **Qui a le droit de dicter** : tous les utilisateurs, ou certains groupes seulement ?
3. **Avertissement juridique** pour les PV : le texte dicté reste un brouillon à relire et à valider.
4. **Coût et capacité** : un serveur GPU si la transcription est hébergée en interne (voir [INFRA.md](INFRA.md)).
