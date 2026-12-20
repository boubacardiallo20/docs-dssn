"""Modèle non géré Reglage (aucune table créée)."""

from django.db import migrations, models


class Migration(migrations.Migration):
    """Déclare le modèle Reglage pour l'admin et ses permissions."""

    initial = True
    dependencies = []

    operations = [
        migrations.CreateModel(
            name="Reglage",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
            ],
            options={
                "verbose_name": "réglage de l'instance",
                "verbose_name_plural": "réglages de l'instance",
                "managed": False,
                "default_permissions": ("view",),
            },
        ),
    ]
