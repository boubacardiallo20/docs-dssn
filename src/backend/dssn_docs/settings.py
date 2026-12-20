"""Réglages Docs × DSSN.

Reprend toutes les configurations d'origine (impress.settings : Development,
Test, Production, Feature…) et ajoute les applications DSSN à INSTALLED_APPS.
Chaque classe hérite de la classe d'origine du même nom : une mise à jour de
Docs qui change ses réglages est donc reprise automatiquement.

Activation : DJANGO_SETTINGS_MODULE=dssn_docs.settings
(DJANGO_CONFIGURATION garde sa valeur habituelle).
"""

import inspect

from configurations import Configuration

from impress import settings as reglages_amont

from .langues import appliquer_langues_traduction

DSSN_APPS = ["dssn_docs"]

# Langues du menu « Traduire » de l'IA : sélection DSSN + wolof (voir langues.py).
appliquer_langues_traduction()


def _deriver(classe):
    """Crée une configuration qui hérite de `classe` avec les apps DSSN."""
    return type(
        classe.__name__,
        (classe,),
        {
            "__module__": __name__,
            "__doc__": f"{classe.__name__} d'origine + applications DSSN.",
            "INSTALLED_APPS": [*classe.INSTALLED_APPS, *DSSN_APPS],
        },
    )


for _nom, _classe in inspect.getmembers(reglages_amont, inspect.isclass):
    if (
        issubclass(_classe, Configuration)
        and _classe is not Configuration
        and _classe.__module__ == reglages_amont.__name__
    ):
        globals()[_nom] = _deriver(_classe)
