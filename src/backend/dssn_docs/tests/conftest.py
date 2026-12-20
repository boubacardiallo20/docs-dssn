"""Fixtures communes aux tests DSSN."""

import io
import math
import wave
from unittest import mock

from django.core.cache import cache

import pytest
from rest_framework.test import APIClient

from core import factories


def faire_wav(secondes=2.0, frequence=16000, canaux=1, volume=8000):
    """WAV de test : un son de 440 Hz (ou du silence si volume=0)."""
    nb = int(secondes * frequence)
    tampon = io.BytesIO()
    with wave.Wave_write(tampon) as wav:
        wav.setnchannels(canaux)
        wav.setsampwidth(2)
        wav.setframerate(frequence)
        echantillons = bytearray()
        for i in range(nb):
            valeur = int(volume * math.sin(2 * math.pi * 440 * i / frequence))
            valeur = max(-32768, min(32767, valeur))
            echantillons += valeur.to_bytes(2, "little", signed=True) * canaux
        wav.writeframes(bytes(echantillons))
    return tampon.getvalue()


@pytest.fixture
def reglages_dictee(settings):
    """Dictée allumée avec un fournisseur fictif et les limites par défaut."""
    settings.DSSN_DICTEE_ENABLED = True
    settings.AI_FEATURE_ENABLED = True
    settings.OPENAI_SDK_BASE_URL = "http://fournisseur.test/v1"
    settings.OPENAI_SDK_API_KEY = "cle-de-test"
    settings.AI_ALLOW_REACH_FROM = "restricted"
    settings.DSSN_DICTEE_LANGUES = ["fr"]
    settings.DSSN_DICTEE_MORCEAU_MAX_SECONDES = 30
    settings.DSSN_DICTEE_QUOTA_MINUTES_HEURE = 30
    settings.DSSN_DICTEE_QUOTA_MINUTES_JOUR = 120
    cache.clear()
    return settings


@pytest.fixture
def editeur():
    """Un agent connecté, éditeur d'un document : (client, utilisateur, document)."""
    utilisateur = factories.UserFactory()
    document = factories.DocumentFactory(users=[(utilisateur, "editor")])
    client = APIClient()
    client.force_login(utilisateur)
    return client, utilisateur, document


@pytest.fixture
def albert():
    """Le fournisseur de transcription, simulé : renvoie une phrase fixe."""
    with mock.patch("dssn_docs.dictee.OpenAI") as classe:
        classe.return_value.audio.transcriptions.create.return_value = mock.Mock(
            text="  Le comité a validé   le budget. "
        )
        yield classe.return_value.audio.transcriptions.create
