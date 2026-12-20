"""URL Docs × DSSN : toutes celles d'origine, puis les routes DSSN.

Activé par ROOT_URLCONF = "dssn_docs.urls" (voir dssn_docs/settings.py) :
impress/urls.py n'est pas modifié.
"""

from django.conf import settings
from django.urls import path

from impress.urls import urlpatterns as urlpatterns_origine

from . import views

PREFIXE = f"api/{settings.API_VERSION}/dssn/"

urlpatterns = [
    path(f"{PREFIXE}config/", views.ConfigDssnView.as_view(), name="dssn-config"),
    path(
        f"{PREFIXE}documents/<uuid:pk>/dictee/",
        views.DicteeView.as_view(),
        name="dssn-dictee",
    ),
    *urlpatterns_origine,
]
