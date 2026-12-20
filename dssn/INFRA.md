# Infrastructure de production

Ce qu'il faut pour faire tourner Docs en production, avec plusieurs
utilisateurs qui éditent en même temps. Rédigé le 20/12/2026 pour Docs
v6.2.0.

Les chiffres viennent de la documentation d'origine : je n'ai rien mesuré
moi-même. Sources :

- `documentation/system-requirements.md` : il date de juin 2025 et décrit
  encore l'ancien serveur de collaboration ;
- `documentation/architecture.md` et `documentation/load-testing.md` : ils
  décrivent l'architecture actuelle, avec yhub ;
- `documentation/installation/`.

## 1. Vue d'ensemble

```mermaid
flowchart LR
  U["Navigateurs"] -->|HTTPS / WSS| LB["Nginx / équilibreur<br/>TLS · routage · contrôle médias"]
  LB --> FRONT["Frontend<br/>fichiers statiques"]
  LB --> BACK["Backend Django ×N"]
  LB --> YSRV["yhub serveur ×N<br/>websockets"]
  BACK --> CEL["Celery ×N"]
  BACK --> YPROV["y-provider ×N"]
  BACK --> DOCSPEC["Docspec"]
  YSRV <--> BACK
  YSRV --> VALKEY[("Valkey<br/>flux des modifications")]
  VALKEY --> YWRK["yhub worker ×N"]
  YWRK --> YPG[("PostgreSQL yhub<br/>contenu des documents")]
  BACK --> PG[("PostgreSQL Django<br/>documents · droits · utilisateurs")]
  BACK --> REDIS[("Redis<br/>sessions · cache · tâches")]
  BACK --> S3[("Stockage S3<br/>pièces jointes · versions")]
  BACK --> OIDC["Fournisseur d'identité OIDC"]
  CEL --> SMTP["Serveur SMTP"]
  BACK -.-> IA["Fournisseur IA<br/>(optionnel)"]
```

## 2. Les briques nécessaires

| Brique | Rôle | Dans le Docker de test | En production |
|---|---|---|---|
| **Frontend** | interface web | `frontend-development` : serveur Next.js en mode dev | fichiers statiques générés une fois et servis par Nginx (pas de Node.js) |
| **Backend Django** (+ Celery) | droits, documents, API, courriels, tâches de fond | `app-dev`, `celery-dev` | image de production, plusieurs copies derrière l'équilibreur |
| **yhub, serveur** | connexions temps réel (websocket) des éditeurs | `yhub`, avec les deux rôles dans un seul conteneur | plusieurs copies ; pas besoin d'envoyer un utilisateur toujours vers la même copie |
| **yhub, worker** | fusionne les modifications et les enregistre | inclus dans `yhub` | conteneur séparé (`YHUB_ROLE`), plusieurs copies |
| **y-provider** | conversion Markdown / HTML / export | ✅ | ✅, sans état, se multiplie facilement |
| **Docspec** | import de fichiers .docx | ✅ | ✅, optionnel |
| **PostgreSQL ×2** | une base pour Django, une pour le contenu des documents (yhub) | ✅ (+ une 3ᵉ pour Keycloak) | serveurs gérés ou réplication, **sauvegardes obligatoires** |
| **Redis + Valkey** | sessions, cache, file de tâches ; flux des modifications en cours | ✅ | avec `appendonly` (écriture sur disque) sur Valkey, sinon les dernières secondes de frappe sont perdues en cas de panne |
| **Stockage objet S3** | pièces jointes, images, historique des versions | MinIO de dev | S3 d'un hébergeur ou MinIO de production, avec sauvegarde |
| **Fournisseur d'identité (OIDC)** | connexion des utilisateurs | Keycloak en mode `start-dev`, avec des comptes de test | Keycloak de production, ou un service d'identité existant |
| **Serveur de courriel (SMTP)** | invitations, demandes d'accès | `mailcatcher`, qui n'envoie rien | vrai serveur SMTP |
| **Nginx / équilibreur** | HTTPS, routage, contrôle d'accès aux médias | Nginx de dev, en HTTP | **HTTPS obligatoire**, nom de domaine |

Selon les besoins, on peut ajouter :

| Brique | Variables | Usage |
|---|---|---|
| Recherche plein texte (« Find » + OpenSearch) | `SEARCH_INDEXER_CLASS`, `INDEXING_URL`, `SEARCH_URL` | recherche dans le contenu des documents |
| Antivirus | `MALWARE_DETECTION_*` | analyse des pièces jointes |
| Supervision | `SENTRY_DSN`, `PROMETHEUS_*` | erreurs, métriques |
| Fournisseur IA | `AI_FEATURE_ENABLED`, `OPENAI_SDK_*` ou `MISTRAL_SDK_*`, `AI_MODEL` | reformuler, résumer, traduire, corriger |
| Traçage IA | `LANGFUSE_*` | détail de chaque appel IA |

### Ce que chaque stockage contient

D'après `architecture.md`, section « Data stores » :

| Stockage | Contient | Perdu s'il disparaît |
|---|---|---|
| PostgreSQL Django | documents, utilisateurs, droits, invitations | tout sauf le texte des documents |
| PostgreSQL yhub | le contenu des documents (état Yjs) | **le texte des documents** |
| Redis | sessions, cache, file Celery | tâches en cours ; tous les utilisateurs sont déconnectés |
| Valkey (yhub) | modifications pas encore enregistrées | les dernières secondes de frappe |
| S3 | pièces jointes, ancien contenu et historique des versions | pièces jointes, historique |

**À sauvegarder en priorité : les deux PostgreSQL et le S3.**

## 3. Dimensionnement

| Utilisateurs actifs en même temps | Infrastructure |
|---|---|
| **≤ 100** | **1 serveur : 32 Go de RAM, 8 vCPU, 50 Go de SSD minimum.** Minimum absolu d'environ 4 Go si l'identité et le stockage sont externes. |
| **100 à quelques milliers** | Plusieurs serveurs ou un **Kubernetes**. On multiplie le backend, yhub (serveurs et workers) et y-provider. PostgreSQL et Redis passent sur des serveurs dédiés ou gérés. |

Mémoire indicative par service en production (`system-requirements.md`) :

| Service | Mémoire |
|---|---|
| PostgreSQL | 2 – 8 Go |
| Backend Django + Celery | 1 – 3 Go |
| Redis | 256 Mo – 2 Go |
| Collaboration (yhub) | 200 Mo – 1 Go (selon le nombre de documents ouverts en même temps) |
| Nginx | < 200 Mo |
| Keycloak (si hébergé) | ≈ 1,3 Go |
| MinIO (si hébergé) | 2 Go et plus |

### Ce qui sature en premier

D'après `load-testing.md` :

1. **La mémoire.** PostgreSQL et Keycloak tombent les premiers.
2. **Le backend.** Chaque connexion ou reconnexion à un document fait
   appeler le backend 2 à 3 fois par yhub (`users/me/`, `abilities/`,
   `accesses/me/`). Une coupure réseau qui reconnecte tout le monde charge
   donc fortement le backend.
3. **Les workers yhub.** Le débit d'enregistrement vaut
   `YHUB_TASK_CONCURRENCY` × le nombre de workers.
4. **Les limites par utilisateur.** L'API accepte 80 requêtes par minute et
   par utilisateur sur les documents, et l'IA 3 par minute et par utilisateur
   (5 par document) ; détail dans [IA.md](IA.md), section 3.

Les outils de test de charge sont fournis : `src/loadtest/` et la
configuration `DJANGO_CONFIGURATION=LoadTest`. Il faut les lancer sur
l'infrastructure cible avant l'ouverture au public.

## 4. Mode de déploiement

| Méthode | Statut |
|---|---|
| **Kubernetes avec leur chart Helm** (`src/helm/`) | **La seule méthode qu'ils utilisent en production** et pour laquelle ils assurent un support. |
| Docker Compose (images `lasuite/impress-*`, exemple dans `documentation/examples/compose/`) | Ils précisent ne pas l'utiliser en production. Envisageable pour un seul serveur de moins de 100 utilisateurs. |
| Scalingo, YunoHost, Coop-Cloud, Nix, Podman | Méthodes de la communauté, sans support des mainteneurs. |

À faire à chaque mise à jour :

- `python manage.py migrate` pour le backend, puis `migrate dssn_docs` pour
  nos ajouts ;
- le script d'initialisation de yhub (`yarn init-db`). yhub ne crée jamais
  son schéma au démarrage ; le chart Helm le lance comme un job.

### Spécifique à notre adaptation

- Variable du backend : `DJANGO_SETTINGS_MODULE=dssn_docs.settings` (voir
  [MODIFS.md](MODIFS.md)).
- Les images doivent être **construites depuis la branche `dssn`** : les
  images publiques `lasuite/impress-*` ne contiennent pas nos ajouts.

## 5. Questions à trancher pour un déploiement au Sénégal

| Question | Ce qu'elle décide |
|---|---|
| **Hébergement** : où les données doivent-elles résider (datacenter national, hébergeur local, cloud) ? | le S3, les PostgreSQL, Kubernetes ou non |
| **Identité** : existe-t-il un service d'authentification de l'administration sénégalaise auquel se brancher, ou faut-il héberger Keycloak ? | le fournisseur OIDC |
| **IA** : Albert est un service de l'administration française, réservé à ses agents. Quel fournisseur pour une production sénégalaise (autre service compatible OpenAI ou Mistral, ou un modèle hébergé soi-même) ? | `OPENAI_SDK_*` / `MISTRAL_SDK_*`, `AI_MODEL` |
| **Courriel** : quel serveur SMTP, et quel nom de domaine ? | `DJANGO_EMAIL_*` |
| **Nombre d'utilisateurs visé** au lancement et à un an | le dimensionnement de la section 3 |

## 6. Différences entre l'installation de test et la production

| Élément du test | À remplacer par |
|---|---|
| `frontend-development` (Next.js dev, port 3000) | build statique servi par Nginx |
| `app-dev` (serveur de développement) | image de production du backend |
| Keycloak `start-dev`, comptes `impress/impress` | fournisseur d'identité réel |
| `mailcatcher` | SMTP réel |
| MinIO de dev, données sur la clé USB | S3 de production avec sauvegarde |
| HTTP sur `localhost` | HTTPS sur un nom de domaine |
| `DJANGO_SECRET_KEY` et clés d'exemple de `env.d/development/` | secrets générés, stockés hors du dépôt |
| `compose.override.yml` (contournements exFAT, port 5434) | sans objet en production |
