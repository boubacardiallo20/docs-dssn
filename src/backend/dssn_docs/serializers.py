"""Serializers DSSN, sur le modèle de core.api.serializers."""

from django.conf import settings

from rest_framework import serializers

# Taille max d'un morceau : 30 s de WAV 48 kHz 16 bits mono ≈ 2,9 Mo.
TAILLE_MAX = 4 * 1024 * 1024
CONTEXTE_MAX = 2000


# pylint: disable=abstract-method
class DicteeSerializer(serializers.Serializer):
    """Un morceau de dictée envoyé par le navigateur."""

    audio = serializers.FileField(required=True, allow_empty_file=False)
    langue = serializers.CharField(required=False, default="fr")
    contexte = serializers.CharField(
        required=False, allow_blank=True, default="", max_length=CONTEXTE_MAX
    )

    def validate_audio(self, value):
        """Refuser les morceaux trop volumineux avant de les lire."""
        if value.size > TAILLE_MAX:
            raise serializers.ValidationError("Morceau audio trop volumineux.")
        return value

    def validate_langue(self, value):
        """Seules les langues de DSSN_DICTEE_LANGUES peuvent être dictées."""
        if value not in settings.DSSN_DICTEE_LANGUES:
            raise serializers.ValidationError(
                f"Langue non disponible pour la dictée : {value}."
            )
        return value
