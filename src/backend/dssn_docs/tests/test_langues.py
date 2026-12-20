"""Tests des langues du menu « Traduire » de l'IA."""

import pytest

from core import enums, factories
from core.api.serializers import AITranslateSerializer

from dssn_docs.langues import (
    LANGUES_AJOUTEES,
    LANGUES_CONSERVEES,
    LANGUES_DJANGO_ORIGINE,
)

pytestmark = pytest.mark.django_db


def test_langues_conservees_existent_dans_django():
    """Chaque langue conservée existe toujours dans Django.

    Échoue si une mise à jour de Django ou de Docs retire ou renomme un code :
    la langue disparaîtrait du menu sans bruit.
    """
    origine = dict(LANGUES_DJANGO_ORIGINE)
    absentes = [code for code in LANGUES_CONSERVEES if code not in origine]
    assert not absentes


def test_langues_menu_exact():
    """Le menu contient exactement la sélection DSSN et le wolof."""
    attendu = set(LANGUES_CONSERVEES) | {code for code, _ in LANGUES_AJOUTEES}
    assert set(enums.ALL_LANGUAGES) == attendu
    assert len(enums.ALL_LANGUAGES) == 15


@pytest.mark.parametrize("code", ["fr", "wo", "ar", "en", "pt", "ru", "zh-hans"])
def test_langues_utiles_presentes(code):
    """Les langues utiles à l'administration sénégalaise sont proposées."""
    assert code in enums.ALL_LANGUAGES


@pytest.mark.parametrize("code", ["ar-dz", "en-gb", "es-mx", "pt-br", "zh-hant", "af"])
def test_langues_retirees_absentes(code):
    """Variantes régionales et autres langues ne sont plus proposées."""
    assert code not in enums.ALL_LANGUAGES


def test_langues_wolof_accepte_par_la_traduction():
    """La requête de traduction accepte « wo » comme langue cible."""
    serializer = AITranslateSerializer(data={"language": "wo", "text": "Merci."})
    assert serializer.is_valid(), serializer.errors


def test_langues_retiree_refusee_par_la_traduction():
    """Une langue retirée du menu est aussi refusée par l'API."""
    serializer = AITranslateSerializer(data={"language": "af", "text": "Merci."})
    assert not serializer.is_valid()


def test_langues_menu_de_l_editeur(client):
    """Le menu de l'éditeur (métadonnées de /documents/) suit la sélection."""
    client.force_login(factories.UserFactory())
    reponse = client.options("/api/v1.0/documents/")
    assert reponse.status_code == 200
    choix = reponse.json()["actions"]["POST"]["language"]["choices"]
    codes = {c["value"] for c in choix}
    assert "wo" in codes
    assert "ar-dz" not in codes
    assert len(codes) == 15


def test_langues_interface_inchangee(settings):
    """Les 5 langues de l'interface de Docs ne changent pas."""
    assert set(dict(settings.LANGUAGES)) == {
        "en-us",
        "fr-fr",
        "de-de",
        "nl-nl",
        "es-es",
    }
