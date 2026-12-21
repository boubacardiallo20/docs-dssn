# Thème « dssn » : les couleurs du Sénégal dans Docs

Docs range ses couleurs dans des thèmes (« default », « dsfr »). Le thème
« dssn » s'y ajoute : c'est le thème par défaut avec d'autres couleurs. Les
tailles, les formes et la police (Inter) ne changent pas.

| Rôle | Docs | Thème dssn |
|---|---|---|
| Couleur principale | `#5E5CD0` | `#00853F` |
| Au survol | `#4844AD` | `#005C2B` |
| Réussite / information | `#027B3E` / `#0069CF` | `#18753C` / `#0063CB` |
| Avertissement / erreur | `#BC4200` / `#D7010E` | `#B34000` / `#CE0500` |
| Gris | bleutés | neutres, `#161616` à `#F9F9F9` |

- Les nuances absentes du DSSN sont calculées entre celles qu'il fournit.
- Le texte des boutons est blanc : la teinte utilisée par Docs n'aurait que 4,3
  de contraste sur le vert (4,5 requis).
- L'or `#FDEF42` n'est pas utilisé : illisible sur fond blanc (1,2).

![Accueil et liste des documents, avant et après](images/theme-1-avant-apres.png)

## Images

![Page d’accueil aux couleurs du Sénégal](images/theme-2-accueil.png)

| Image | Moyen |
|---|---|
| Icône de Docs (en-tête, accueil, pied de page) | `public/assets/dssn/icon-docs.svg`, choisie par `src/backend/dssn_docs/theme.json` |
| Icône animée de l'en-tête | `public/assets/dssn/Docs-lottie.json`, choisie par `theme/images.ts` |
| Icônes de documents et sous-documents | dessins de Docs, recolorés par `theme/icones.css` |
| Illustration de l'accueil | `theme/images/accueil.jpg`, tirée de celle de Docs par `dssn/outils/illustration_accueil.py` (verts, peau plus sombre) |

`theme.json` est une copie de la configuration de Docs
(`impress/configuration/theme/default.json`) où seule l'icône change.

## Garde-fous

Après une mise à jour de Docs, un test échoue si :

- les jetons générés ne correspondent plus à `couleurs.ts` ;
- un texte devient moins lisible que dans Docs, sous 4,5 de contraste (textes
  des messages, boutons et surfaces) ;
- Docs change son logo, son animation ou ses icônes de documents : nos versions
  sont à refaire ;
- Docs change un réglage de `default.json` : le reporter dans `theme.json`, ou
  l'ajouter à `ADAPTES` dans `test_theme.py` si l'écart est voulu.

Le script de l'illustration s'arrête si l'image de Docs n'est plus la même.

`yarn build` refuse un fichier mal mis en forme : lancer
`npx prettier --check .` dans `apps/impress` avant une mise en production.

Limite : à la toute première visite, la roue de chargement est violette un court
instant, le temps que le thème soit connu.

## Activer ou retirer

`FRONTEND_THEME=dssn` et `THEME_CUSTOMIZATION_FILE_PATH=/app/dssn_docs/theme.json`
dans `env.d/development/common`, puis `docker compose up -d --no-deps app-dev`
et `docker compose exec nginx nginx -s reload` (sans quoi les images des documents
ne s'affichent plus : nginx garde l'ancienne adresse du serveur).
Sans ces lignes, Docs reprend ses couleurs et ses images. En production : mêmes
variables dans l'environnement du backend.

## Modifier une couleur

1. Changer `src/frontend/apps/impress/src/features/dssn/theme/couleurs.ts`.
2. Régénérer les jetons :

```bash
docker compose exec frontend-development sh -c 'cd /home/frontend/apps/impress \
  && npx cunningham -g css,ts -o src/cunningham --utility-classes \
  && npx prettier --write src/cunningham && npx stylelint --fix "src/cunningham/*.css"'
```

`cunningham-tokens.css` et `cunningham-tokens.ts` sont des fichiers générés. En
cas de conflit lors d'une mise à jour, prendre la version officielle, puis
relancer cette commande. Un test échoue si les jetons ne sont plus à jour.

## Reste à faire

- icône d'onglet, liens du pied de page, drapeau et « République du Sénégal » :
  proposition en attente, voir [LOGOS.md](LOGOS.md) ;
- images encore violettes ou bleues : captures d'écran de l'accueil, pages
  d'erreur, présentation des fonctions ;
- couleurs hors thème : ombres, liens des PDF, e-mails (`#000091`).
