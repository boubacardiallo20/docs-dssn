"""Tests des langues ajoutées au menu « Traduire » de l'IA."""

import pytest

from core import enums, factories
from core.api.serializers import AITranslateSerializer

pytestmark = pytest.mark.django_db


def test_langues_wolof_dans_la_liste_de_traduction():
    """Le wolof fait partie des langues cibles de l'IA."""
    assert enums.ALL_LANGUAGES["wo"] == "Wolof"
    assert "ar" in enums.ALL_LANGUAGES  # les langues d'origine restent


def test_langues_wolof_accepte_par_la_traduction():
    """La requête de traduction accepte « wo » comme langue cible."""
    serializer = AITranslateSerializer(data={"language": "wo", "text": "Merci."})
    assert serializer.is_valid(), serializer.errors


def test_langues_wolof_dans_le_menu(client):
    """Le menu de l'éditeur (métadonnées de /documents/) propose le wolof."""
    client.force_login(factories.UserFactory())
    reponse = client.options("/api/v1.0/documents/")
    assert reponse.status_code == 200
    choix = reponse.json()["actions"]["POST"]["language"]["choices"]
    assert {"value": "wo", "display_name": "Wolof"} in choix


def test_langues_interface_inchangee(settings):
    """L'interface de Docs ne passe pas en wolof : seules ses 5 langues restent."""
    assert "wo" not in dict(settings.LANGUAGES)
