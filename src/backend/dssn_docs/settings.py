"""Réglages Docs × DSSN.

Reprend toutes les configurations d'origine (impress.settings : Development,
Test, Production, Feature…) et ajoute les applications DSSN à INSTALLED_APPS.
Chaque classe hérite de la classe d'origine du même nom : une mise à jour de
Docs qui change ses réglages est donc reprise automatiquement.

Activation : DJANGO_SETTINGS_MODULE=dssn_docs.settings
(DJANGO_CONFIGURATION garde sa valeur habituelle).
"""

import inspect

from configurations import Configuration, values

from impress import settings as reglages_amont

from .langues import appliquer_langues_traduction

DSSN_APPS = ["dssn_docs"]


def _reglages_dssn():
    """Réglages propres à DSSN, ajoutés à chaque configuration.

    Une nouvelle instance par classe : django-configurations lit chaque
    valeur dans l'environnement au chargement de la classe choisie.
    """
    return {
        # URL : celles d'origine (impress.urls) + les routes DSSN.
        "ROOT_URLCONF": "dssn_docs.urls",
        # Dictée vocale (voir dssn/DICTEE.md). Éteinte par défaut.
        "DSSN_DICTEE_ENABLED": values.BooleanValue(
            False, environ_name="DSSN_DICTEE_ENABLED", environ_prefix=None
        ),
        "DSSN_DICTEE_MODEL": values.Value(
            "whisper-large-v3", environ_name="DSSN_DICTEE_MODEL", environ_prefix=None
        ),
        # Langues que l'on peut dicter (codes ISO 639-1 compris par Whisper).
        "DSSN_DICTEE_LANGUES": values.ListValue(
            ["fr"], environ_name="DSSN_DICTEE_LANGUES", environ_prefix=None
        ),
        # Durée max d'un morceau envoyé au serveur (fenêtre de Whisper : 30 s).
        "DSSN_DICTEE_MORCEAU_MAX_SECONDES": values.PositiveIntegerValue(
            30, environ_name="DSSN_DICTEE_MORCEAU_MAX_SECONDES", environ_prefix=None
        ),
        # Durée max d'une partie de dictée, affichée par la barre de progression.
        "DSSN_DICTEE_PARTIE_MAX_SECONDES": values.PositiveIntegerValue(
            120, environ_name="DSSN_DICTEE_PARTIE_MAX_SECONDES", environ_prefix=None
        ),
        # Quotas par agent, comptés en minutes d'audio (pas en nombre d'appels).
        "DSSN_DICTEE_QUOTA_MINUTES_HEURE": values.PositiveIntegerValue(
            30, environ_name="DSSN_DICTEE_QUOTA_MINUTES_HEURE", environ_prefix=None
        ),
        "DSSN_DICTEE_QUOTA_MINUTES_JOUR": values.PositiveIntegerValue(
            120, environ_name="DSSN_DICTEE_QUOTA_MINUTES_JOUR", environ_prefix=None
        ),
    }


# Langues du menu « Traduire » de l'IA : sélection DSSN + wolof (voir langues.py).
appliquer_langues_traduction()


def _avec_debits_dssn(rest_framework):
    """REST_FRAMEWORK d'origine + débit (nombre de requêtes) de la dictée.

    Même mécanisme que les débits d'origine (« user_list_burst »…) : la
    classe dssn_docs.throttling.DicteeThrottle lit la clé « dssn_dictee ».
    Il borne aussi les morceaux muets, qui ne comptent pas dans le quota en
    minutes d'audio.
    """
    debits = dict(rest_framework.get("DEFAULT_THROTTLE_RATES", {}))
    debits["dssn_dictee"] = values.Value(
        "120/minute", environ_name="DSSN_DICTEE_THROTTLE_RATE", environ_prefix=None
    )
    return {**rest_framework, "DEFAULT_THROTTLE_RATES": debits}


def _deriver(classe):
    """Crée une configuration qui hérite de `classe` avec les apps DSSN."""
    return type(
        classe.__name__,
        (classe,),
        {
            "__module__": __name__,
            "__doc__": f"{classe.__name__} d'origine + applications DSSN.",
            "INSTALLED_APPS": [*classe.INSTALLED_APPS, *DSSN_APPS],
            "REST_FRAMEWORK": _avec_debits_dssn(classe.REST_FRAMEWORK),
            **_reglages_dssn(),
        },
    )


for _nom, _classe in inspect.getmembers(reglages_amont, inspect.isclass):
    if (
        issubclass(_classe, Configuration)
        and _classe is not Configuration
        and _classe.__module__ == reglages_amont.__name__
    ):
        globals()[_nom] = _deriver(_classe)
