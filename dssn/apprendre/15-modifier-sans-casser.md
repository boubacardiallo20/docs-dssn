# 15. Modifier sans casser

**Objectif :** changer Docs pour nos besoins, et garder la possibilité de prendre
chaque nouvelle version officielle en quelques minutes. Savoir aussi proposer une
correction à l'équipe officielle.

## Le principe

Notre dépôt suit le dépôt officiel. Chaque nouvelle version officielle doit pouvoir
entrer dans notre branche sans tout réécrire. Pour cela, une seule règle :
**on ajoute plutôt qu'on modifie** ([`dssn/README.md`](../README.md)).

| Élément | Rôle |
|---|---|
| remote `upstream` | le dépôt officiel `suitenumerique/docs`, en lecture seule (l'envoi y est bloqué : adresse `INTERDIT-lecture-seule`) |
| remote `origin` | notre fork, `boubacardiallo20/docs-dssn` |
| branche `main` | copie exacte de l'officiel, jamais modifiée |
| branche `dssn` | une version officielle (v6.2.0) + nos commits |
| dossier `dssn/` | nos notes, nos scripts, ce guide |

Un fichier **ajouté** ne crée jamais de conflit à la mise à jour. Un fichier
d'origine **modifié** peut en créer un, à chaque version. Le but est donc d'en
modifier le moins possible, et de noter chacun.

## Où brancher un ajout, sans toucher à l'original

Docs prévoit déjà des points d'entrée. Les utiliser avant de modifier un fichier :

| Besoin | Point d'entrée prévu | Exemple chez nous |
|---|---|---|
| un réglage, une application Django, une route | notre module de réglages qui reprend l'original | [`dssn_docs/settings.py`](../../src/backend/dssn_docs/settings.py), `ROOT_URLCONF` vers [`dssn_docs/urls.py`](../../src/backend/dssn_docs/urls.py) (chapitre 11) |
| des couleurs | thème Cunningham, `FRONTEND_THEME` | thème `dssn` ([`THEME.md`](../THEME.md)) |
| des icônes, un logo, un pied de page | `THEME_CUSTOMIZATION_FILE_PATH` (fichier JSON) | [`dssn_docs/theme.json`](../../src/backend/dssn_docs/theme.json) |
| du CSS ou du JavaScript en plus | `FRONTEND_CSS_URL`, `FRONTEND_JS_URL` | pas encore utilisé |
| un nouveau composant d'interface | dossier `src/features/dssn/` | dictée, page de garde, sommaire, numérotation |
| un texte traduit | [`features/dssn/traductions.ts`](../../src/frontend/apps/impress/src/features/dssn/traductions.ts) | textes DSSN en 4 langues |
| une page d'administration | une application Django à nous | « Réglages de l'instance » |

Il reste des cas sans point d'entrée : ajouter un bloc à l'éditeur, une entrée au
menu « / », une option à l'export. Là, on modifie le fichier d'origine, avec la plus
petite ligne possible.

## Modifier un fichier d'origine : la méthode

1. **Une ligne d'appel, pas du code.** Le travail est fait dans un fichier à nous ;
   le fichier d'origine ne reçoit qu'un import et une ligne qui l'appelle.
2. **Marquer la ligne** d'un commentaire `DSSN`, pour la retrouver après un conflit.
3. **Noter** le fichier dans [`MODIFS.md`](../MODIFS.md), section « Fichiers
   d'origine modifiés » : quoi, pourquoi, depuis quand.
4. **Tester** dans le même commit (chapitre 14).

Exemple réel, l'enregistreur de dictée dans
[`BlockNoteEditor.tsx`](../../src/frontend/apps/impress/src/features/docs/doc-editor/components/BlockNoteEditor.tsx) :
un import et une ligne `<DicteeDSSN doc={doc} />`, tout le reste est dans
`features/dssn/dictee/`.

Pour voir toutes les lignes marquées :

```bash
cd /media/impact01/KINGSTON1/RESEARCH/DOCS_DSSN/docs
grep -rn "DSSN" src/frontend/apps/impress/src/features/docs src/frontend/apps/impress/src/features/home \
  src/frontend/apps/impress/src/features/header src/frontend/servers/y-provider/src/blockSpecs/index.ts \
  src/frontend/apps/impress/cunningham.ts src/frontend/apps/impress/src/pages/globals.css env.d/development/common
```

### Les trois endroits du schéma

Un nouveau bloc d'éditeur doit être déclaré à **trois** endroits, sinon il se perd
(chapitre 7) : l'éditeur, les trois exports (PDF, Word, ODT) et le serveur y-provider.
Un bloc oublié côté y-provider disparaît à l'import et à la conversion ; oublié dans
un export, il fait échouer l'export.

## Voir ce qui a été modifié

```bash
bash dssn/bin/modifs-upstream.sh
```

Le 22/12/2026, sur v6.2.0 : **16 fichiers d'origine** modifiés (2 360 lignes
ajoutées, dont 2 255 dans les deux fichiers générés du thème), et une soixantaine de
fichiers ajoutés hors de `dssn/`, sans risque.

Les deux fichiers générés (`cunningham-tokens.css` et `.ts`) ne se fusionnent pas à
la main : en cas de conflit, reprendre la version officielle puis les régénérer
([`THEME.md`](../THEME.md)).

## Prendre une nouvelle version officielle

```bash
cd /media/impact01/KINGSTON1/RESEARCH/DOCS_DSSN/docs
git status                          # doit être propre : tout commité
bash dssn/bin/maj-upstream.sh       # ou : bash dssn/bin/maj-upstream.sh v6.3.0
```

Le script [`maj-upstream.sh`](../bin/maj-upstream.sh) :

1. récupère les versions officielles ;
2. annonce les fichiers à risque : ceux que nous avons modifiés **et** que la
   nouvelle version modifie aussi ;
3. fusionne la version dans `dssn` ;
4. lance les tests de nos ajouts (`tests-dssn.sh`).

Puis, à la main :

1. lire [`UPGRADE.md`](../../UPGRADE.md) et le
   [`CHANGELOG.md`](../../CHANGELOG.md) de la nouvelle version : réglages renommés,
   migrations, changements de yhub ;
2. reconstruire et relancer **sans** effacer les bases :
   `make build` (les quatre images de développement : backend, yhub, y-provider, interface ; `make build` ne touche à aucune base), puis
   `docker compose up -d`, puis `docker compose restart nginx` (chapitre 2) ;
3. appliquer les migrations :
   `docker compose exec app-dev python manage.py migrate` ;
4. lancer les quatre familles de tests (chapitre 14) ;
5. noter la nouvelle base dans [`MODIFS.md`](../MODIFS.md), section « Base
   officielle ».

Faites une sauvegarde complète **avant** (chapitre 13) : une migration ne se défait
pas toujours.

Le 22/12/2026, v6.2.0 est la dernière version ; la branche officielle `main` a deux
commits de plus, qui ne touchent que le journal des changements.

### Si la fusion s'arrête sur un conflit

```bash
git status                          # les fichiers en conflit
git diff                            # les deux versions, marquées <<<<<<< et >>>>>>>
```

Pour chaque fichier : garder la version officielle, puis remettre nos lignes marquées
`DSSN` (la liste est dans [`MODIFS.md`](../MODIFS.md)). Puis `git add` et
`git commit`. Pour tout annuler et revenir à l'état d'avant : `git merge --abort`.

## Écrire un commit

Nous suivons le format officiel ([`CONTRIBUTING.md`](../../CONTRIBUTING.md),
lignes 128 à 157) : un gitmoji, une portée entre parenthèses, un titre court.

```
✨(dssn) numérotation des pages dans les exports

Explication : quoi et pourquoi.
```

Gitmojis courants : ✨ ajout, 🐛 correction, 📝 documentation, ✅ tests, ♻️
réorganisation, ⬆️ mise à jour, 🔧 réglage.

Règles officielles qui valent aussi chez nous :

- un commit = un sujet ; les tests et la documentation d'un changement vont **dans le
  même commit** ;
- avant de commiter, vérifier que rien de secret n'est dans le diff :
  `git diff --cached | grep -iE "key|secret|password|token"` (les valeurs de
  développement publiques, comme `password-e2e-webkit`, sont acceptables).

Après un commit, l'envoyer sur notre fork :

```bash
git push origin refs/heads/dssn:refs/heads/dssn
```

L'adresse complète évite d'envoyer une autre branche par erreur.

## Proposer une correction au projet officiel

Une correction utile à tous a sa place dans le projet officiel : elle nous évite
ensuite de la garder nous-mêmes à chaque version. Exemples possibles, trouvés en
écrivant ce guide :

- le rappel de l'antivirus qui perd l'en-tête `Content-Disposition` (chapitre 8) ;
- une purge des documents sortis de la corbeille (chapitre 13) ;
- une erreur claire au lieu d'une erreur 500 quand le type d'un fichier importé est
  faux (chapitre 9).

Méthode :

1. **Jamais la branche `dssn` entière.** Une pull request ouverte depuis le fork vise
   par défaut le dépôt officiel : vérifier la cible avant de valider.
2. Une petite branche partie de l'officiel, avec la seule correction :
   ```bash
   git fetch upstream
   git switch -c correction-content-disposition upstream/main
   # … la correction et son test …
   git commit --signoff
   git push origin correction-content-disposition
   ```
3. Ouvrir la pull request depuis cette branche, sur GitHub.

Règles du projet officiel ([`CONTRIBUTING.md`](../../CONTRIBUTING.md), lignes 187
à 206), plus strictes que les nôtres :

- chaque commit est **signé** (`--signoff`, et de préférence `-S`) par une personne,
  qui en répond ;
- l'aide d'une IA est permise, mais doit être **dite dans la pull request** ;
- il est **interdit** de mettre une IA comme coauteur dans les commits
  (`Co-Authored-By`, `Assisted-by`…) ;
- une pull request ouverte par un agent automatique est fermée sans lecture : c'est
  la personne qui l'ouvre et qui sait l'expliquer.

Nos commits sur `dssn` portent une ligne `Co-Authored-By` : ils ne doivent donc pas
être repris tels quels dans une branche proposée à l'officiel. La correction y est
réécrite, ou recommitée sans cette ligne.

## Les conventions du code officiel

[`AGENTS.md`](../../AGENTS.md) est la meilleure page pour coder dans Docs, même pour
une personne. À retenir :

- backend : réglages par `django-configurations` ; un test par action dans
  `core/tests/documents/test_api_documents_<action>.py` ; préférer la fixture
  `settings` de pytest à `override_settings` ;
- frontend : React Query pour l'API, `fetchAPI` pour tout appel, textes traduits par
  `useTranslation` ;
- yhub : réglages lus et vérifiés au démarrage dans `src/config.ts` ;
- vérifier petit d'abord (un fichier de test), élargir ensuite.

## Exercice : voir le risque d'une prochaine version

Sans rien fusionner, comparer nos fichiers modifiés à ce qui a changé en amont
depuis v6.2.0 :

```bash
git fetch upstream --tags
comm -12 <(git diff --name-only v6.2.0 dssn -- . ':(exclude)dssn' | sort) \
         <(git diff --name-only v6.2.0 upstream/main | sort)
```

Le 22/12/2026, la réponse est vide : la prochaine fusion n'aura pas de conflit.
Refaites-le quand une nouvelle version sort : chaque nom affiché est un fichier à
regarder de près.

## Ce qu'il faut retenir

- Ajouter dans `dssn/`, `dssn_docs/` et `features/dssn/` ; modifier l'original d'une
  seule ligne marquée `DSSN`, notée dans `MODIFS.md`.
- `maj-upstream.sh` fusionne et teste ; sauvegarder avant, migrer et tester après.
- Pousser avec `refs/heads/dssn:refs/heads/dssn`, jamais vers `upstream`.
- Une correction pour tous : petite branche depuis `upstream/main`, commits signés
  par une personne, sans IA coauteur.
