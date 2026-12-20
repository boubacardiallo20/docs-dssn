"""Modèles de dssn_docs."""

from django.db import models


class Reglage(models.Model):
    """Entrée d'admin « Réglages de l'instance ».

    Modèle non géré (aucune table) : il sert seulement à faire apparaître la
    page dans l'admin et à créer la permission « view_reglage », qu'on peut
    donner à un membre du staff qui n'est pas superutilisateur.
    """

    class Meta:
        managed = False
        default_permissions = ("view",)
        verbose_name = "réglage de l'instance"
        verbose_name_plural = "réglages de l'instance"

    def __str__(self):
        return str(self._meta.verbose_name)
