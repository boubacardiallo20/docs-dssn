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
| Export Word (DOCX) / ODT | ⚠️ à vérifier | Aucune gestion du sens droite-à-gauche trouvée dans `doc-export/` ni dans les exporteurs BlockNote. Les paragraphes arabes risquent de s'ouvrir alignés à gauche dans Word. |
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
| Traduction IA vers le wolof | ❌ vérifié | `wo` absent de la liste. Les modèles d'IA sont encore faibles en langues nationales : à tester avant de le proposer. |
| Dictée vocale | 🔲 | Albert propose `whisper-large-v3`. Utile pour les procès-verbaux en français ; qualité en wolof à mesurer. |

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
| Court terme | Police arabe dans l'export PDF | `doc-export/exporterPDF.ts` → à proposer au projet officiel | 🔲 |
| Court terme | Sens droite-à-gauche dans les exports DOCX / ODT (vérifier d'abord) | `doc-export/` → à proposer au projet officiel | 🔲 |
| Court terme | Interface en wolof | traductions (Crowdin) | 🔲 |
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
