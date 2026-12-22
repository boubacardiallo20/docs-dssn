# Docs × DSSN

Adaptation de [suitenumerique/docs](https://github.com/suitenumerique/docs)
(éditeur collaboratif de La Suite numérique, licence MIT) au **Design System
du Sénégal (DSSN)**, source : `~/Documents/ASP_3STR/sites-conformes/dssn`.

## Principe : rester à jour avec l'original

| Élément | Rôle |
|---|---|
| remote `upstream` | le dépôt officiel suitenumerique/docs (lecture seule) |
| remote `origin` | notre fork public : https://github.com/boubacardiallo20/docs-dssn (sauvegarde et partage) |
| branche `main` | copie exacte de `upstream/main`, jamais modifiée |
| branche `dssn` | notre travail : une version officielle + nos commits |
| dossier `dssn/` | tout ce qu'on ajoute (thème, CSS, logos, notes, scripts) |

Règle : **on ajoute plutôt qu'on modifie.** Docs prévoit déjà des points de
personnalisation (thème Cunningham, `FRONTEND_CSS_URL`, `FRONTEND_JS_URL`,
fichier `THEME_CUSTOMIZATION_FILE_PATH`). Un fichier neuf dans `dssn/` ne
crée jamais de conflit lors d'une mise à jour. Chaque fichier d'origine qu'on
doit quand même modifier est noté dans [MODIFS.md](MODIFS.md).

## Code ajouté au backend

Le code Python ajouté est dans `src/backend/dssn_docs/` (une application
Django neuve). Il est activé sans toucher aux réglages d'origine par
`DJANGO_SETTINGS_MODULE=dssn_docs.settings`, qui hérite de chaque
configuration de `impress.settings`. Détails : [MODIFS.md](MODIFS.md).

Pages ajoutées :

- admin → **Paramètres de Docs › Réglages de l'instance** (`/admin/dssn_docs/reglage/`) :
  tous les réglages du backend, leur variable d'environnement, leur source
  (env / défaut), secrets masqués. Accès : superutilisateur, ou staff avec la
  permission « Can view réglage de l'instance ».

## Commandes

```bash
# Voir quels fichiers d'origine la branche dssn a modifiés
bash dssn/bin/modifs-upstream.sh

# Passer à une nouvelle version officielle (par défaut : la dernière stable)
bash dssn/bin/maj-upstream.sh          # ou : bash dssn/bin/maj-upstream.sh v6.3.0

# Tester les ajouts DSSN (fait aussi automatiquement après chaque mise à jour)
bash dssn/bin/tests-dssn.sh

# Tester tout le backend (officiel + DSSN), en ne signalant que les échecs inattendus
bash dssn/bin/tests-backend.sh          # 4 min ; ne pas ajouter d'images dans Docs pendant ce temps

# Appeler l'API comme le navigateur, avec un compte de test (webkit, chromium, firefox)
bash dssn/bin/api.sh connexion webkit && bash dssn/bin/api.sh get /users/me/

# Envoyer nos commits sur GitHub (après chaque commit ou série de commits)
git push origin refs/heads/dssn:refs/heads/dssn

# Voir l'historique de nos seules modifications
git log --oneline v6.2.0..dssn
```

Format des commits, comme le projet d'origine (gitmoji) avec la portée `dssn` :
`🎨(dssn) thème couleurs Sénégal`, `📝(dssn) étude du backend`…

## Contenu

- [apprendre/](apprendre/README.md) : **maîtriser Docs étape par étape** (16 chapitres, exercices vérifiés)
- [ETUDE.md](ETUDE.md) : étude du projet et plan d'adaptation
- [MODIFS.md](MODIFS.md) : registre des modifications et des mises à jour
- [INFRA.md](INFRA.md) : infrastructure nécessaire en production
- [IA.md](IA.md) : **l'IA dans Docs** (configuration, limites d'utilisation, langues, qualité, journaux)
- [ACTIONS-IA.md](ACTIONS-IA.md) : **nouvelles actions d'IA pour l'administration** (à démarrer)
- [DICTEE.md](DICTEE.md) : **dictée vocale** (`/dict`, texte tel quel ou traduit) — fonctionne en dev, éteinte par défaut
- [THEME.md](THEME.md) : couleurs du Sénégal, activation et modification
- [LOGOS.md](LOGOS.md) : icône d'onglet, pied de page et drapeau (proposition, pas encore appliquée)
- [PISTES.md](PISTES.md) : améliorations pour l'administration sénégalaise (arabe, langues nationales, documents officiels…)
- `bin/` : scripts de suivi

## Pull requests

Une pull request ouverte depuis le fork vise par défaut **le dépôt
officiel**. Ne jamais proposer la branche `dssn` entière à l'original. Pour
une correction utile à tous (ex. police arabe du PDF), créer une petite
branche à partir de `upstream/main`, n'y mettre que la correction, et
ouvrir la pull request depuis cette branche.

L'envoi vers `upstream` est bloqué localement
(`git remote set-url --push upstream INTERDIT-lecture-seule`).

## Disque exFAT

Le dépôt est sur une clé exFAT : ni liens symboliques ni droits d'exécution.
Le dépôt est configuré avec `core.symlinks=false` et `core.fileMode=false` ;
lancer les scripts avec `bash script.sh`. Les images Docker et les volumes
restent sur le disque système.
