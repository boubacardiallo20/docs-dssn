# 10. L'IA

**Objectif :** comprendre le chemin d'une demande d'IA, de la sélection d'un texte
jusqu'à Albert, et savoir où se règlent les modèles, les limites et les langues.

La référence est notre note [`IA.md`](../IA.md) : configuration, consignes exactes
envoyées au modèle, limites, langues, qualité mesurée, journaux. Ce chapitre montre
le code et fait l'essai ; il ne répète pas la note.

> **La clé Albert expire le 31/12/2026.** Après cette date, les actions d'IA et la
> dictée répondent par une erreur. Mettre la nouvelle clé dans
> `env.d/development/common.local` (`OPENAI_SDK_API_KEY`), puis recréer le backend
> (chapitre 2).

## Le chemin

```mermaid
sequenceDiagram
  actor N as Navigateur
  participant D as Django
  participant A as Albert (internet)
  N->>D: POST /documents/<id>/ai-transform/ {"action": "correct", "text": "…"}
  D->>D: capacité ai_transform ? limites de débit ? action connue ?
  D->>A: chat/completions : consigne (système) + texte (utilisateur), modèle AI_MODEL
  A-->>D: le texte corrigé
  D-->>N: {"answer": "…"}
```

1. L'interface envoie le texte sélectionné, en Markdown, avec le nom de l'action.
2. Django ([`ai_transform`](../../src/backend/core/api/viewsets.py#L2528) ou
   [`ai_translate`](../../src/backend/core/api/viewsets.py#L2566)) vérifie la
   capacité, les deux limites de débit, puis l'action ou la langue.
3. [`legacy.py`](../../src/backend/core/services/ai_services/legacy.py) choisit la
   consigne et appelle le fournisseur (`call_ai_api`, ligne 143 pour une API
   compatible OpenAI).
4. La réponse revient telle quelle. **Rien n'est enregistré** : ni le texte, ni la
   réponse, ni le nombre de jetons. L'interface remplace la sélection si la personne
   accepte.

## Qui peut s'en servir

Il faut pouvoir **modifier** le document. `AI_ALLOW_REACH_FROM` (défaut
`authenticated`) précise comment ce droit compte
([`get_abilities`](../../src/backend/core/models.py#L1480), calcul de `ai_access`) :

| Valeur | L'IA est permise à… |
|---|---|
| `public` | tout éditeur, même par un lien public |
| `authenticated` (ici) | tout éditeur connecté, par accès nommé ou par lien |
| `restricted` | seulement les éditeurs ayant un accès nommé |

## Les limites de débit

Deux compteurs, gardés dans Redis
([`throttling.py`](../../src/backend/core/api/throttling.py#L159)) :

| Par… | Minute | Heure | Jour | Réglage |
|---|---|---|---|---|
| document | 5 | 100 | 500 | `AI_DOCUMENT_RATE_THROTTLE_RATES` |
| personne | 3 | 50 | 200 | `AI_USER_RATE_THROTTLE_RATES` |

Au-delà : `429 Too Many Requests`. Trois demandes par minute et par personne, c'est
peu pour un usage réel : à revoir avant la production ([`IA.md`](../IA.md),
section 3).

## Deux interfaces d'IA

| Interface | Réglage | Licence | Ici |
|---|---|---|---|
| « legacy » : un menu d'actions sur la sélection | `AI_FEATURE_LEGACY_ENABLED` | MIT | **active** |
| BlockNote AI : une conversation dans l'éditeur, par `ai-proxy` | `AI_FEATURE_BLOCKNOTE_ENABLED` | **GPL** (paquet `@blocknote/xl-ai`) | éteinte |

`AI_FEATURE_ENABLED=True` est l'interrupteur général. Un seul modèle (`AI_MODEL`)
sert à toutes les actions.

## Les langues de traduction

La liste du menu « Traduire » vient de Django, réduite par nos soins à 15 langues,
wolof ajouté ([`dssn_docs/langues.py`](../../src/backend/dssn_docs/langues.py),
chapitre 11). Une langue hors liste est refusée (`400 "…" is not a valid choice`).
C'est aussi la cause des 10 tests officiels qui échouent exprès (chapitre 14).

## Exercice : une correction, deux refus

Avec le document d'essai du chapitre 5 (`webkit` propriétaire, `firefox` lecteur par
le lien). **Un seul appel part vers Albert.**

```bash
cd /media/impact01/KINGSTON1/RESEARCH/DOCS_DSSN/docs
A="bash dssn/bin/api.sh"
time $A post /documents/$ID/ai-transform/ '{"action": "correct", "text": "Les agent ont reçu le courier hier."}'
DSSN_COMPTE=firefox $A post /documents/$ID/ai-transform/ '{"action": "correct", "text": "test"}'
$A post /documents/$ID/ai-translate/ '{"language": "xx", "text": "test"}'
```

Résultats du 22/12/2026 :

| Appel | Réponse |
|---|---|
| correction par l'éditeur | `{"answer": "Les agents ont reçu le courrier hier."}`, 200, en 0,9 seconde |
| même demande par le lecteur | 403 : il ne peut pas modifier |
| langue `xx` | 400 `"xx" is not a valid choice.` |

Dans `docker compose logs app-dev`, on voit
`POST https://albert.api.etalab.gouv.fr/v1/chat/completions "HTTP/1.1 200 OK"`, mais
ni le texte ni la réponse.

## Ce qu'il faut retenir

- Django sert d'intermédiaire : le navigateur ne parle jamais à Albert, et la clé reste
  sur le serveur.
- Il faut le droit de modifier ; 3 demandes par minute et par personne.
- Rien n'est gardé, ni dans Docs ni dans ses journaux.
- La clé Albert expire le 31/12/2026 ; Albert est réservé aux agents de l'État
  français : un autre fournisseur sera nécessaire au Sénégal.
