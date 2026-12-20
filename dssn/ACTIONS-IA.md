# Nouvelles actions d'IA pour l'administration

Proposé le 20/12/2026, **à démarrer lors d'une prochaine séance**. Rien
n'est encore développé.

Contexte : Docs propose 7 actions d'IA (Utiliser comme un prompt,
Reformuler, Résumer, Corriger, Embellir, Emojifier, Traduire), avec des
consignes génériques en anglais. Voir [IA.md](IA.md), section 1, et l'image
[images/prompts-ia.png](images/prompts-ia.png).

Statuts : 🔲 à faire · 🔄 en cours · ✔️ fait · ❌ abandonné

## 1. Fonctionnement technique (vérifié dans le code le 20/12/2026)

| Partie | Où | Ajout possible sans modifier l'origine ? |
|---|---|---|
| Consigne envoyée au modèle | dictionnaire `AI_ACTIONS`, `src/backend/core/services/ai_services/legacy.py` | **Probablement** : compléter le dictionnaire depuis `dssn_docs`. ⚠️ `AITranslateSerializer` / le serializer des actions copie la liste des choix à l'import (`ChoiceField(choices=AI_ACTIONS)`, `core/api/serializers.py`) : l'ajout doit se faire avant cet import. Et `legacy.py` lit les réglages à l'import, donc pas depuis `dssn_docs/settings.py` (import circulaire). À étudier : `AppConfig.ready()` ou une autre solution. |
| Bouton dans le menu « Actions IA » | écrit en dur dans `src/frontend/apps/impress/src/features/docs/doc-editor/components/AI/AIButtonMIT.tsx`, type `AITransformActions` | **Non** : modification d'un fichier d'origine du frontend, puis reconstruction. À inscrire dans [MODIFS.md](MODIFS.md). Autre voie : proposer au projet officiel des actions configurables. |
| Libellés traduits | `src/frontend/apps/impress/src/i18n/translations.json` | Non (fichier d'origine), sauf passage par les traductions surchargées du JSON de personnalisation (`THEME_CUSTOMIZATION_FILE_PATH`) : à vérifier. |
| Limites d'usage | 3 actions / minute / utilisateur, 5 / minute / document | Chaque nouvelle action consomme le même quota. |

**Utilisable dès aujourd'hui, sans code :** le bouton **« Utiliser comme un
prompt »**. On écrit la consigne au-dessus du texte, on sélectionne le
tout, et l'IA l'exécute. Une bibliothèque de consignes prêtes à copier
couvre déjà l'essentiel (étape 1 du plan).

## 2. Actions proposées

### Rédaction administrative (prioritaires)

| Action | Ce qu'elle ferait | Priorité | Statut |
|---|---|---|---|
| **Style administratif** | réécrire en registre administratif : vouvoiement, formules consacrées, ton neutre | ⭐ | 🔲 |
| **Rédiger un courrier** | à partir de notes : objet, références, formule d'appel, corps, formule de politesse | ⭐ | 🔲 |
| **Note de synthèse** | pour un décideur : contexte, enjeux, options, recommandation (« Note à l'attention de Monsieur le Ministre ») | ⭐ | 🔲 |
| Projet d'acte | structure d'arrêté ou de décision : « Vu… », « Considérant… », « Article 1er… » | | 🔲 |
| Projet de réponse à un usager | à partir du courrier reçu | | 🔲 |

### Réunions et suivi

| Action | Ce qu'elle ferait | Priorité | Statut |
|---|---|---|---|
| **Procès-verbal / compte rendu** | à partir de notes brutes : participants, points abordés, décisions | ⭐ | 🔲 |
| Extraire les actions | tableau « qui, quoi, pour quand » | | 🔲 |
| Extraire les données | montants, dates, références, mis en tableau | | 🔲 |

### Communication avec les citoyens

| Action | Ce qu'elle ferait | Priorité | Statut |
|---|---|---|---|
| **Langage clair** | simplifier un texte administratif pour le grand public | ⭐ | 🔲 |
| Expliquer un texte de loi | en termes simples, avec ses conséquences pratiques | | 🔲 |
| Communiqué | communiqué de presse ou message court à partir d'une décision | | 🔲 |
| FAQ | questions-réponses à partir d'une procédure | | 🔲 |

### Contrôle et conformité

| Action | Ce qu'elle ferait | Priorité | Statut |
|---|---|---|---|
| **Vérifier la cohérence** | signaler sans réécrire : dates incohérentes, montants qui ne concordent pas, numérotation des articles, références manquantes | ⭐ | 🔲 |
| Repérer les données personnelles | signaler noms, numéros d'identité, téléphones (loi n° 2008-12) | | 🔲 |
| Traduction avec terminologie | traduire en respectant un glossaire administratif | | 🔲 |

### Actions existantes à revoir

| Action | Proposition | Statut |
|---|---|---|
| Emojifier | **retirer du menu** : inadapté aux documents officiels | 🔲 |
| Traduire | consigne adaptée : registre administratif, vouvoiement, orthographe officielle du wolof ; mesurer l'effet sur les 9 phrases de test ([PISTES.md](PISTES.md), section 2) | 🔲 |
| Reformuler, Résumer, Corriger | consignes en français, adaptées au contexte administratif | 🔲 |

## 3. Précautions

- **Validation humaine obligatoire**, surtout pour les projets d'actes et
  les explications juridiques : le modèle peut inventer une référence de
  loi ou un article.
- **Confidentialité :** chaque action envoie le texte au fournisseur d'IA.
  Par exemple, l'action « Repérer les données personnelles » envoie
  justement ces données au fournisseur. Pour les documents sensibles, il
  faut un fournisseur hébergé au Sénégal ([INFRA.md](INFRA.md), section 5).
- **Quota :** 3 actions par minute et par utilisateur. Plus d'actions,
  c'est un quota consommé plus vite, y compris celui de la clé Albert,
  partagée avec PACIA et **expirant le 31/12/2026**.
- **Licence :** rester sur l'interface « legacy » (MIT). L'interface
  BlockNote AI est sous GPL.

## 4. Plan pour la prochaine séance

| Étape | Contenu | Fichiers d'origine touchés | Statut |
|---|---|---|---|
| 1 | **Bibliothèque de consignes** en français (`dssn/CONSIGNES-IA.md`) pour les 6 actions prioritaires (⭐), à utiliser avec « Utiliser comme un prompt » | aucun | 🔲 |
| 2 | **Tester** ces consignes sur Albert (`gemma-4-31b-it`) avec de vrais exemples administratifs (courrier, notes de réunion, texte de loi), noter les résultats ici | aucun | 🔲 |
| 3 | Tester une consigne de traduction adaptée sur les 9 phrases wolof | aucun | 🔲 |
| 4 | Ajouter côté serveur les consignes retenues (`AI_ACTIONS`) depuis `dssn_docs`, avec des tests | aucun (à confirmer) | 🔲 |
| 5 | Ajouter les boutons au menu, retirer « Emojifier » | `AIButtonMIT.tsx` (+ traductions) → noter dans MODIFS.md | 🔲 |
| 6 | Proposer au projet officiel des actions configurables (évite de maintenir l'étape 5) | pull request | 🔲 |

**Avant de commencer :** vérifier que la clé Albert est toujours valide
(elle expire le 31/12/2026) et que Docs tourne (`make run` dans le dossier
du dépôt, puis `docker compose restart nginx`).

**Dictée vocale :** sujet à part, avec son propre plan dans
[DICTEE.md](DICTEE.md) (fonctionne en développement depuis le 20/12/2026).
