"""Déclaration de l'application dssn_docs."""

from django.apps import AppConfig


class DssnDocsConfig(AppConfig):
    """Application des ajouts DSSN à Docs."""

    name = "dssn_docs"
    verbose_name = "DSSN"
    default_auto_field = "django.db.models.BigAutoField"
