"""Admin de dssn_docs : page de lecture des réglages de l'instance."""

import os

from django.conf import settings
from django.contrib import admin
from django.core.exceptions import PermissionDenied
from django.template.response import TemplateResponse

from .models import Reglage
from .reglages import lister_reglages


@admin.register(Reglage)
class ReglageAdmin(admin.ModelAdmin):
    """Affiche les réglages en lecture seule, secrets masqués."""

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    def has_view_permission(self, request, obj=None):
        utilisateur = request.user
        return bool(
            utilisateur.is_active
            and utilisateur.is_staff
            and utilisateur.has_perm("dssn_docs.view_reglage")
        )

    def changelist_view(self, request, extra_context=None):
        if not self.has_view_permission(request):
            raise PermissionDenied
        recherche = request.GET.get("q", "").strip()
        groupes = lister_reglages(recherche)
        contexte = {
            **self.admin_site.each_context(request),
            "title": "Réglages de l'instance",
            "opts": self.model._meta,  # noqa: SLF001
            "groupes": groupes,
            "recherche": recherche,
            "total": sum(len(lignes) for _, lignes in groupes),
            "nb_env": sum(l.depuis_env for _, lignes in groupes for l in lignes),
            "module": os.environ.get("DJANGO_SETTINGS_MODULE", ""),
            "configuration": os.environ.get("DJANGO_CONFIGURATION", ""),
            "version": getattr(settings, "RELEASE", ""),
            **(extra_context or {}),
        }
        return TemplateResponse(
            request, "admin/dssn_docs/reglages.html", contexte
        )
