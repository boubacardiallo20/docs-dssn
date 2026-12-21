# Logos et pied de page : proposition

**État au 21/12/2026 : proposition en attente, rien n'est appliqué dans Docs.**
L'icône de Docs, elle, est déjà en vert (voir [THEME.md](THEME.md)).

![Maquette : icône d'onglet, pied de page et accueil](images/theme-3-logos-proposition.png)

## 1. Icône d'onglet

Aujourd'hui : icône de Docs violette (`/assets/favicon-light.png` et
`favicon-dark.png`).

| Choix | Pour | Contre |
|---|---|---|
| **A. Icône de Docs en vert** (conseillé) | l'onglet de Docs se reconnaît tout de suite | moins officiel |
| B. Drapeau du DSSN | officiel | la même icône que les autres sites basés sur le DSSN |

À faire : `favicon.light` et `favicon.dark` dans
`src/backend/dssn_docs/theme.json`. Vérifier la lisibilité sur un navigateur en
mode sombre.

## 2. Pied de page

Drapeau, « République du Sénégal » et devise à gauche de « Docs ».

Liens proposés à la place de DINUM, ZenDiS et BlockNote.js :

| Lien affiché | Adresse | Vérifié le 21/12/2026 |
|---|---|---|
| Gouvernement du Sénégal | https://primature.sn/ | répond |
| Présidence de la République | https://www.presidence.sn/ | répond |
| Service public | https://e-senegal.sn/ | répond |
| GitHub | https://github.com/suitenumerique/docs/ | déjà en place |

- GitHub reste, pour citer le projet d'origine.
- En option : ministère des Télécommunications et du Numérique,
  https://www.mctn.sn/ (répond).
- `senegal.gouv.sn` et `servicepublic.gouv.sn` ne répondaient pas ce jour-là.

« Mentions légales », « Données personnelles et cookies » et « Accessibilité »
ne mènent nulle part (`#`). Les masquer tant que les textes n'existent pas.

À faire : `footer` dans `theme.json` pour les liens. Le bloc officiel demande un
petit composant DSSN, car la configuration n'accepte qu'un logo.

## 3. Page d'accueil

Le même bloc officiel en haut à gauche, avant « Docs ». Sur téléphone : le
drapeau seul.

Ressource : `artwork/senegal-flag.svg` du DSSN. Le texte reste en police Inter
(Marianne est réservée aux services de l'État français).

## À décider avant d'appliquer

- [ ] icône d'onglet : A ou B ;
- [ ] liste des liens, avec ou sans le ministère ;
- [ ] textes ou adresses des mentions légales, données personnelles et
  accessibilité ;
- [ ] accord de l'administration concernée avant une mise en ligne publique : le
  bloc « République du Sénégal » présente le site comme un service de l'État.

Une fois appliqué : ajouter à `ADAPTES`, dans
`src/backend/dssn_docs/tests/test_theme.py`, les réglages changés dans
`theme.json`, et noter les fichiers d'origine touchés dans `MODIFS.md`.
