"""Déclaration de l'application dssn_docs."""

from django.apps import AppConfig


class DssnDocsConfig(AppConfig):
    """Ajouts à Docs (section d'admin « Paramètres de Docs »)."""

    name = "dssn_docs"
    verbose_name = "Paramètres de Docs"
    default_auto_field = "django.db.models.BigAutoField"
