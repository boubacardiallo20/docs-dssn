"""Lecture des réglages Django de l'instance, avec masquage des secrets."""

import ast
import functools
import inspect
import os
import pprint
import re
from dataclasses import dataclass

from django.conf import settings

MASQUE = "•••••• (masqué)"
LONGUEUR_MAX = 3000

# Un réglage dont le nom contient l'un de ces mots est traité comme secret.
MOTS_SECRETS = (
    "KEY",
    "SECRET",
    "PASSWORD",
    "PASSWD",
    "TOKEN",
    "DSN",
    "PRIVATE",
    "CREDENTIAL",
)

# Identifiants dans une URL : scheme://utilisateur:motdepasse@hôte
_URL_IDENTIFIANTS = re.compile(r"(\w[\w+.-]*://)[^/@\s]+@")

# Ordre d'affichage : (titre, préfixes de noms de réglages)
CATEGORIES = (
    ("Intelligence artificielle", ("AI_", "OPENAI_", "MISTRAL_", "LANGFUSE_")),
    ("Apparence et interface", ("FRONTEND_", "THEME_")),
    ("Collaboration", ("COLLABORATION_", "Y_PROVIDER", "YHUB")),
    (
        "Authentification",
        ("OIDC_", "LOGIN_", "LOGOUT_", "AUTH", "SESSION_", "CSRF_", "JWT_", "USER_"),
    ),
    (
        "Documents, médias et conversion",
        (
            "DOCUMENT_",
            "AWS_",
            "MEDIA_",
            "STORAGES",
            "STATIC",
            "CONVERSION_",
            "TRASHBIN_",
        ),
    ),
    ("Courriels", ("EMAIL_",)),
    ("Langues", ("LANGUAGE", "TIME_ZONE", "USE_I18N", "USE_TZ", "PARLER_", "LOCALE")),
    ("Base de données, cache et tâches", ("DATABASE", "CACHES", "REDIS", "CELERY_")),
    ("Recherche", ("SEARCH_",)),
    ("Supervision", ("SENTRY_", "POSTHOG_", "LOGGING", "PROMETHEUS", "SILK")),
)
AUTRES = "Autres"


def est_secret(nom):
    """Le nom du réglage désigne-t-il un secret ?"""
    nom = str(nom).upper()
    return any(mot in nom for mot in MOTS_SECRETS)


def masquer(valeur, nom=""):
    """Retourne `valeur` avec les secrets remplacés, récursivement."""
    if isinstance(valeur, dict):
        return {cle: masquer(val, cle) for cle, val in valeur.items()}
    if isinstance(valeur, (list, tuple, set, frozenset)):
        elements = [masquer(val, nom) for val in valeur]
        return tuple(elements) if isinstance(valeur, tuple) else elements
    if isinstance(valeur, (str, bytes)):
        if valeur and est_secret(nom):
            return MASQUE
        if isinstance(valeur, str):
            return _URL_IDENTIFIANTS.sub(r"\1••••@", valeur)
    return valeur


def categorie(nom):
    """Titre de la catégorie d'un réglage."""
    for titre, prefixes in CATEGORIES:
        if nom.startswith(prefixes):
            return titre
    return AUTRES


def _est_value(appel):
    """L'appel construit-il une valeur django-configurations (values.X(...)) ?"""
    fonction = appel.func
    if isinstance(fonction, ast.Attribute):
        return isinstance(fonction.value, ast.Name) and fonction.value.id == "values"
    return isinstance(fonction, ast.Name) and fonction.id.endswith("Value")


def _nom_env(appel, nom_reglage):
    """Nom de la variable d'environnement lue par un appel values.X(...)."""
    mots = {mot.arg: mot.value for mot in appel.keywords}
    environ_name = mots.get("environ_name")
    if isinstance(environ_name, ast.Constant) and isinstance(environ_name.value, str):
        nom = environ_name.value
    elif nom_reglage:
        nom = nom_reglage
    else:
        return None
    prefixe = mots.get("environ_prefix")
    if prefixe is None:  # préfixe par défaut de django-configurations
        return f"DJANGO_{nom}"
    if isinstance(prefixe, ast.Constant) and prefixe.value:
        return f"{prefixe.value}_{nom}"
    return nom


@functools.cache
def variables_env():
    """{réglage: (variables d'environnement…)} lu dans impress/settings.py.

    L'analyse se fait sur le code source d'origine : elle suit donc
    automatiquement les réglages ajoutés ou renommés par une mise à jour.
    """
    from impress import settings as reglages_amont  # noqa: PLC0415  # pylint: disable=import-outside-toplevel

    resultat = {}
    arbre = ast.parse(inspect.getsource(reglages_amont))
    for classe in (n for n in ast.walk(arbre) if isinstance(n, ast.ClassDef)):
        for instruction in classe.body:
            if not (
                isinstance(instruction, ast.Assign)
                and len(instruction.targets) == 1
                and isinstance(instruction.targets[0], ast.Name)
                and instruction.targets[0].id.isupper()
            ):
                continue
            reglage = instruction.targets[0].id
            noms = resultat.setdefault(reglage, [])
            for appel in ast.walk(instruction.value):
                if isinstance(appel, ast.Call) and _est_value(appel):
                    principal = reglage if appel is instruction.value else None
                    nom = _nom_env(appel, principal)
                    if nom and nom not in noms:
                        noms.append(nom)
    return {reglage: tuple(noms) for reglage, noms in resultat.items() if noms}


@dataclass(frozen=True)
class Ligne:
    """Un réglage tel qu'affiché."""

    nom: str
    valeur: str
    depuis_env: bool
    secret: bool
    variables: tuple = ()


def lister_reglages(recherche=""):
    """Réglages de l'instance, groupés par catégorie : [(titre, [Ligne…])]."""
    recherche = recherche.strip().upper()
    groupes = {titre: [] for titre, _ in CATEGORIES}
    groupes[AUTRES] = []
    correspondances = variables_env()
    # set() : dir() liste deux fois les réglages déjà mis en cache par Django
    for nom in sorted(set(dir(settings))):
        if not nom.isupper():
            continue
        variables = correspondances.get(nom, ())
        if recherche and not any(recherche in n for n in (nom, *variables)):
            continue
        texte = pprint.pformat(masquer(getattr(settings, nom), nom), width=100)
        if len(texte) > LONGUEUR_MAX:
            texte = texte[:LONGUEUR_MAX] + " …"
        groupes[categorie(nom)].append(
            Ligne(
                nom=nom,
                valeur=texte,
                depuis_env=any(v in os.environ for v in (nom, *variables)),
                secret=est_secret(nom),
                variables=variables,
            )
        )
    return [(titre, lignes) for titre, lignes in groupes.items() if lignes]
