"""URL Docs × DSSN : toutes celles d'origine, puis les routes DSSN.

Activé par ROOT_URLCONF = "dssn_docs.urls" (voir dssn_docs/settings.py) :
impress/urls.py n'est pas modifié.

La liste d'origine est relue à chaque lecture de `urlpatterns`, au lieu d'être
copiée une fois à l'import : les tests de Docs rechargent impress.urls après
avoir changé un réglage (core/tests/utils/urls.py), et une copie figée leur
servirait les anciennes routes (404 sur l'API externe, par exemple).
"""

from django.conf import settings
from django.urls import path

import impress.urls

from . import views

PREFIXE = f"api/{settings.API_VERSION}/dssn/"

urlpatterns_dssn = [
    path(f"{PREFIXE}config/", views.ConfigDssnView.as_view(), name="dssn-config"),
    path(
        f"{PREFIXE}documents/<uuid:pk>/dictee/",
        views.DicteeView.as_view(),
        name="dssn-dictee",
    ),
]


def __getattr__(nom):
    """`urlpatterns` : routes DSSN, puis celles d'origine telles qu'elles sont maintenant."""
    if nom == "urlpatterns":
        return [*urlpatterns_dssn, *impress.urls.urlpatterns]
    raise AttributeError(f"module {__name__!r} has no attribute {nom!r}")
