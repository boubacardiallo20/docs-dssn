# Pistes d'amélioration pour l'administration sénégalaise

Analyse du 20/12/2026, sur Docs v6.2.0 installé en local. Chaque constat
indique s'il a été **vérifié** (dans le code ou par un test dans l'appli) ou
s'il reste **à vérifier**.

Statuts : ✅ existe · ⚠️ partiel ou problème · ❌ absent ·
🔲 à faire · 🔄 en cours · ✔️ fait

## 1. Écriture arabe

| Point | État | Constat |
|---|---|---|
| Écrire en arabe dans un document | ✅ vérifié dans le code | Depuis la v6.1.1 (commit `0f8e7b38e`), chaque bloc reçoit `dir="auto"` (`doc-editor/components/BlockNoteEditor.tsx`) : un paragraphe arabe s'écrit et s'aligne de droite à gauche, à côté de paragraphes en français. |
| Saisie au clavier | ✅ | Disposition « Arabe » du système (Ubuntu, Windows). Un clavier virtuel intégré serait un ajout possible. |
| Traduction IA vers l'arabe | ✅ vérifié | `ar` fait partie des 99 langues du menu « Traduire » (`core/enums.py`, liste des langues de Django). |
| **Export PDF** | ❌ **vérifié par un test le 20/12/2026** | Le texte arabe sort en carrés vides. L'export PDF (Typst, `@blocknote/xl-pdf-exporter` 0.57.1) n'embarque qu'Inter (latin), New Computer Modern Math, Geist Mono et Noto Color Emoji. Le navigateur ne donne pas accès aux polices du système : sans police arabe fournie, pas de glyphes. |
| Export Word (DOCX) | ⚠️ **vérifié par un test le 20/12/2026** (ouvert dans LibreOffice) | **Les lettres s'affichent** : le traitement de texte utilise les polices du système. **Le sens du paragraphe est faux** : aligné à gauche et traité de gauche à droite, avec le point final à droite et « اليوم (AI) » placé en tête au lieu de sa place dans la phrase. Aucune gestion du sens droite-à-gauche dans `doc-export/` ni dans les exporteurs BlockNote. Correction : marquer les paragraphes arabes comme droite-à-gauche (`w:bidi` dans le DOCX). |
| Export ODT | ⚠️ à vérifier | Même absence de gestion du sens droite-à-gauche dans le code. |
| Interface de Docs en arabe | ❌ vérifié | 17 langues d'interface (`i18n/translations.json`), sans l'arabe. Il faut traduire les textes ET inverser la mise en page (menus à droite) : gros chantier. |
| Wolofal / ajami (langues nationales en caractères arabes) | ⚠️ à vérifier | Mêmes besoins que l'arabe, plus une police qui contient les lettres arabes étendues (Noto Naskh Arabic ou Noto Sans Arabic, licence OFL : couverture à confirmer). |

### Correction de l'export PDF

L'exporteur prévoit le cas. Son option `fonts` accepte les polices par
défaut complétées d'autres polices
(`loadDefaultBodyFonts().then((f) => [...f, maPolice])`, d'après
`pdfExporter.d.ts`).

1. Choisir une police arabe libre : **Noto Naskh Arabic** ou **Amiri**
   (OFL).
2. La passer à `DocsPDFExporter` (`doc-export/exporterPDF.ts`) avec l'option
   `fonts`, et l'ajouter en police de repli après Inter. Il faut vérifier que
   l'option `fontFamily` accepte une liste de repli. La police est
   sélectionnée par le nom de famille inscrit dans le fichier : un nom
   différent produit un avertissement `unknown font family`.
3. Tester un document mixte français + arabe, puis un texte en wolofal.

C'est une **modification d'un fichier d'origine**. À proposer au projet
officiel (pull request sur suitenumerique/docs, voire sur BlockNote pour
une police de repli par défaut), plutôt que de la garder dans la branche
`dssn`.

## 2. Langues nationales

| Piste | État | Remarque |
|---|---|---|
| Interface en wolof, puis pulaar, sérère, diola, mandinka, soninké | ❌ | Traductions gérées avec Crowdin (`crowdin/`). Une langue ajoutée profite aussi au projet officiel. Django ne connaît pas le code `wo` : il faudra le déclarer. |
| Traduction IA vers le wolof | ✔️ ajouté le 20/12/2026 | Le wolof est dans le menu « Traduire » (`dssn_docs/langues.py`, aucun fichier d'origine modifié). Qualité limitée : voir ci-dessous. |
| Réduire la liste des langues de traduction | ✔️ 20/12/2026 | 15 langues : français, wolof, arabe, anglais, portugais, espagnol et langues des grands partenaires (russe, chinois, allemand, italien, japonais, coréen, turc, hindi, swahili). Les 85 autres sont en commentaire dans `dssn_docs/langues.py`, à supprimer plus tard. |
| Dictée vocale | ✔️ en dev | `/dict` dans l'éditeur : dictée en français, texte tel quel ou traduit (wolof, anglais, arabe…), parties de 2 min, quotas en minutes. Éteinte par défaut ; reste à mesurer sur de vraies dictées : [DICTEE.md](DICTEE.md). Pas de wolof parlé dans Whisper. |

### Traduction vers le wolof

**Obstacle 1 : le menu** (✔️ levé le 20/12/2026). Docs ne traduit pas lui-même : il envoie le texte
au modèle configuré (`AI_MODEL`, ici `gemma-4-31b-it` via Albert) avec la
consigne « traduis en {langue} ». La liste des langues proposées est celle
de Django (99 langues), qui ne contient pas le wolof. On ne peut donc pas le
choisir, même si un modèle savait le faire. C'est une petite modification
de code.

**Obstacle 2 : la qualité.** Test du 20/12/2026, phrase « Les citoyens
sont invités à retirer leur carte d'identité à la mairie avant le 31
janvier. » :

| Modèle (Albert) | Sortie |
|---|---|
| `gemma-4-31b-it` | « Ñu ngi sàkkal mbooloom rew mi ñëw jël seen kaarte identité ci mairie bi, lépp before 31 janvier. » : mélange de wolof, de mots français non traduits et d'un mot anglais (« before ») |
| `gpt-oss-120b` | « Jóóma yi ñoo tax ci jëmmal ay kart yu xam ci ndam jariñu 31 jànwyëb bi. » : sens à juger par un locuteur |
| `ministral-3-8b-instruct-2512` | inutilisable (caractères arabes et cyrilliques, mots sans sens) |

Aucun n'est utilisable tel quel pour un texte officiel. À faire juger par
des locuteurs natifs.

**Sens inverse, wolof → français** (test du 20/12/2026). Les 9 phrases ont
été envoyées en une seule liste HTML. Pour gemma, l'appel est passé par la
vraie fonction « Traduire » de Docs (`ai-translate`, langue `fr`). Pour les
deux autres modèles, la même consigne leur a été envoyée directement. Les
traductions de référence sont proposées par l'assistant et restent à
valider par un locuteur.

| # | Wolof | Référence | gemma-4-31b-it (Docs) | gpt-oss-120b | ministral-3-8b |
|---|---|---|---|---|---|
| 1 | Na nga def? | Comment vas-tu ? | ✅ Comment vas-tu ? | ✅ Comment ça va ? | ❌ Qu'est-ce que c'est ? |
| 2 | Jërëjëf. | Merci. | ✅ Merci. | ✅ Merci. | ❌ Oh, oui. |
| 3 | Maa ngi tudd Musaa. | Je m'appelle Moussa. | ✅ Je m'appelle Moussa. | ✅ Je m'appelle Musaa. | ❌ Je vais toujours mourir. |
| 4 | Dama bëgg dem ca marse ba. | Je veux aller au marché. | ✅ identique | ✅ identique | ❌ hors sujet |
| 5 | Ñaata la? | C'est combien ? | ✅ C'est combien ? | ❌ Qui es-tu ? | ❌ hors sujet |
| 6 | Ndax mën nga ma dimbali? | Peux-tu m'aider ? | ✅ Peux-tu m'aider ? | ❌ Peux-tu me pardonner ? | ❌ hors sujet |
| 7 | Senegaal réew mu teraanga la. | Le Sénégal est un pays d'hospitalité. | ✅ … pays de terroir et d'hospitalité (ajout de « terroir ») | ⚠️ … un beau pays | ❌ hors sujet |
| 8 | Ndank ndank mooy jàpp golo ci ñaay. | Doucement, doucement, on attrape le singe dans la forêt. | ✅ Petit à petit, on attrape le singe dans la brousse. | ❌ … le cheval au marché | ❌ hors sujet |
| 9 | Dafa war ngeen indi seen kaart idantite ci meeri bi. | Vous devez apporter votre carte d'identité à la mairie. | ✅ Vous devez apporter vos cartes d'identité à la mairie. | ⚠️ … présenter … au guichet | ❌ hors sujet |
| | **Total** | | **9/9** | **4/9 (+2 partiels)** | **0/9** |

**Sens français → wolof, mêmes 9 phrases** (test du 20/12/2026). Docs
refuse la langue : `{"language":["\"wo\" is not a valid choice."]}`
(HTTP 400). Les modèles ont donc reçu directement la consigne de Docs avec
la langue « Wolof ». Référence : les phrases wolof d'origine. Évaluation de
l'assistant, à valider par un locuteur.

| # | Français | Référence wolof | gemma-4-31b-it | gpt-oss-120b | ministral-3-8b |
|---|---|---|---|---|---|
| 1 | Comment vas-tu ? | Na nga def? | ✅ Nanga def ? | ✅ Naka nga def? (autre salutation courante) | ❌ |
| 2 | Merci. | Jërëjëf. | ✅ Jërejëf. (accent) | ✅ Jërëjëf. | ❌ |
| 3 | Je m'appelle Moussa. | Maa ngi tudd Musaa. | ✅ Moussa laa tudd. (autre tournure) | ✅ Maa ngi tudd Moussa. | ❌ |
| 4 | Je veux aller au marché. | Dama bëgg dem ca marse ba. | ✅ Dama bëgg dem marsebi. | ❌ … dem ci suuf (« par terre ») | ❌ |
| 5 | C'est combien ? | Ñaata la? | ✅ Ñaata la ? | ❌ Naka la? | ❌ |
| 6 | Peux-tu m'aider ? | Ndax mën nga ma dimbali? | ✅ Mën nga ma dimbali ? | ❌ | ❌ |
| 7 | Le Sénégal est un pays d'hospitalité. | Senegaal réew mu teraanga la. | ✅ Senegaal réewu teranga la. | ❌ (« pays de paix ») | ❌ |
| 8 | Doucement, doucement, on attrape le singe dans la forêt. | Ndank ndank mooy jàpp golo ci ñaay. | ❌ Ndànk-ndànk, mooy jënd kër. (« … on achète une maison ») | ❌ | ❌ |
| 9 | Vous devez apporter votre carte d'identité à la mairie. | Dafa war ngeen indi seen kaart idantite ci meeri bi. | ⚠️ Faw nga yobb sa kaarte d'identité ci mairie bi. (sens juste, mais « tu » au lieu de « vous », mots français) | ❌ | ❌ |
| | **Total** | | **7/9 + 1 partiel** | **3/9** | **0/9** |

Constats :

- **gemma-4-31b-it, le modèle configuré dans Docs, comprend bien le wolof
  courant** et le traduit correctement en français, proverbe compris. La
  structure HTML (liste) est conservée.
- **En français → wolof, gemma s'en sort bien sur les phrases simples du
  quotidien** (7/9), mais :
  - il **ne connaît pas les proverbes** et en invente le sens ;
  - sur le **vocabulaire administratif**, il garde les mots français
    (« kaarte d'identité », « mairie ») et perd le vouvoiement ;
  - le premier test, une phrase administrative plus longue, donnait un
    mélange wolof / français / anglais.

  Il peut aider à rédiger un brouillon, à faire **relire obligatoirement
  par un locuteur**, jamais pour un texte officiel publié tel quel.
- **Le sens wolof → français est plus fiable que le sens inverse.**
  Comprendre le wolof est plus facile pour le modèle que l'écrire.
- Test limité à 9 phrases simples. Un vrai test demanderait des textes
  administratifs authentiques, de l'orthographe non standard (wolof écrit
  « à la française ») et des textes en wolofal.
- Usage réaliste dès maintenant : **comprendre en français un courrier ou
  un message reçu en wolof**. Mais le menu de Docs ne propose pas le wolof
  comme langue *source* : il traduit « vers » une langue, et le français
  est bien dans la liste. Il suffit donc de sélectionner le texte wolof puis
  « Traduire → Français ».

**Modèles spécialisés existants** (recherche du 20/12/2026) :

| Modèle / service | Wolof | Remarques |
|---|---|---|
| NLLB-200 (Meta) | ✅ | modèle ouvert de traduction, base des travaux sur le wolof ; **licence CC-BY-NC 4.0 (usage non commercial) à vérifier pour un usage administratif** |
| Variantes NLLB affinées français ↔ wolof (Hugging Face : `cifope/nllb-200-wo-fr-distilled-600M`, `bilalfaye/nllb-200-distilled-600M-wo-fr-en`, `cibfaye/nllb-fr-wo`, `Lahad/nllb200-francais-wolof`) | ✅ | modèles de la communauté, petits (600M), hébergeables localement ; évaluations publiées faibles ou sur trop peu de phrases |
| Google Traduction | ✅ depuis juin 2024 | service externe : envoyer des textes administratifs à Google pose la question de la souveraineté |
| Grands modèles de langage ouverts | ⚠️ | un article de 2025 constate l'absence de LLM ouvert dédié au wolof |

**Intégration possible.** NLLB n'est pas un modèle de conversation. Il
faudrait un petit service qui l'expose avec une API compatible OpenAI, et
diriger vers lui les traductions wolof, tandis que le reste passe par le
modèle principal.

## 3. Documents administratifs officiels

Vérifié dans le code : Docs n'a **ni modèles de documents, ni filigrane, ni
signature**.

| Piste | Détail |
|---|---|
| Modèles officiels | arrêté, décret, note de service, lettre, procès-verbal, compte rendu, avec en-tête « République du Sénégal », devise « Un Peuple – Un But – Une Foi », ministère et direction |
| Références | n° d'enregistrement, date, objet, ampliation |
| Mentions de diffusion | « Diffusion restreinte », « Confidentiel » |
| Filigrane « PROJET » | sur les versions de travail |
| Export PDF/A | format d'archivage |

## 4. Circuit de validation

| Piste | Détail |
|---|---|
| Circuit de visa | rédacteur → chef de service → directeur → ministre, avec visas successifs, comme un parapheur |
| Signature électronique | avec horodatage ; identifier l'autorité de certification reconnue au Sénégal |
| Version validée figée | l'historique des versions existe (`doc-versioning`) ; ajouter le statut « version signée, non modifiable » |

## 5. Souveraineté et conformité

| Piste | Détail |
|---|---|
| Hébergement national | options à confirmer : Sénégal Numérique SA, datacenter de Diamniadio |
| Données personnelles | loi n° 2008-12 ; Commission de protection des données personnelles (CDP) |
| Journal d'audit | qui a lu, modifié ou partagé quel document |
| Archivage | durées de conservation, versement aux Archives nationales |
| IA souveraine | modèle hébergé au Sénégal plutôt qu'Albert, service de l'administration française réservé à ses agents |

## 6. Réseau et terrain

| Piste | Détail |
|---|---|
| Connexions lentes, coupures | Docs a un mode hors ligne (service worker) : à tester en conditions 3G. `load-testing.md` signale qu'une vague de reconnexions surcharge le backend : à prévoir dans le dimensionnement ([INFRA.md](INFRA.md)). |
| Téléphone | ergonomie à vérifier pour les agents sur le terrain |

## 7. Identité et organisation

| Piste | Détail |
|---|---|
| Connexion unique des agents | fournisseur OIDC de l'administration, s'il existe ([INFRA.md](INFRA.md), section 5) |
| Annuaire | par ministère et direction, pour partager entre services |
| Charte DSSN | couleurs, logos, accessibilité : étape prévue dans [ETUDE.md](ETUDE.md) |

## 8. Feuille de route

| Horizon | Chantier | Fichiers d'origine touchés | Statut |
|---|---|---|---|
| Court terme | Thème DSSN (JSON de personnalisation + CSS) | aucun | 🔲 |
| Court terme | Volumes nommés pour `postgresql`, `kc_postgresql` et `redis` (aujourd'hui anonymes : un `docker compose down` les perd) | `compose.yml` | 🔲 |
| Court terme | Limiter `celery-dev` à 2 processus (`--concurrency 2`) : 20 aujourd'hui, 2 Go de mémoire | `compose.yml` | 🔲 |
| Moyen terme | Purge des documents sortis de la corbeille (base, yhub, MinIO) | à proposer au projet officiel | 🔲 |
| Court terme | Police arabe dans l'export PDF | `doc-export/exporterPDF.ts` → à proposer au projet officiel | 🔲 |
| Court terme | Sens droite-à-gauche dans les exports DOCX (problème confirmé) et ODT | `doc-export/` → à proposer au projet officiel | 🔲 |
| Court terme | Wolof dans le menu « Traduire » | aucun | ✔️ |
| Court terme | Réduire la liste des langues de traduction | aucun | ✔️ |
| Court terme | Interface en wolof | traductions (Crowdin) | 🔲 |
| Court terme | Nouvelles actions d'IA pour l'administration ([ACTIONS-IA.md](ACTIONS-IA.md)) | aucun pour les consignes ; `AIButtonMIT.tsx` pour le menu | 🔲 |
| Moyen terme | Modèles de documents officiels | à étudier | 🔲 |
| Moyen terme | Filigrane et mentions de diffusion | à étudier | 🔲 |
| Moyen terme | Export PDF/A | à étudier | 🔲 |
| Moyen terme | Journal d'audit | possible dans `dssn_docs` | 🔲 |
| Long terme | Circuit de visa | à étudier | 🔲 |
| Long terme | Signature électronique | à étudier | 🔲 |
| Long terme | Archivage | à étudier | 🔲 |
| Long terme | IA hébergée au Sénégal | configuration seulement | 🔲 |
| Long terme | Interface entièrement en arabe | traductions + mise en page | 🔲 |

**Principe :** plus on propose de corrections au projet officiel (exports
arabes, traductions), moins la branche `dssn` s'éloigne de l'original, et
plus les mises à jour restent simples.
