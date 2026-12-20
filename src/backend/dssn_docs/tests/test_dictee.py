"""Tests de la dictée vocale (fournisseur simulé, aucun appel réseau)."""

import io
import math
import wave
from unittest import mock

from django.core.cache import cache

import pytest
from rest_framework.test import APIClient

from core import factories
from dssn_docs import dictee

pytestmark = pytest.mark.django_db


def faire_wav(secondes=2.0, frequence=16000, canaux=1, volume=8000):
    """WAV de test : un son de 440 Hz (ou du silence si volume=0)."""
    nb = int(secondes * frequence)
    tampon = io.BytesIO()
    with wave.open(tampon, "wb") as wav:
        wav.setnchannels(canaux)
        wav.setsampwidth(2)
        wav.setframerate(frequence)
        echantillons = bytearray()
        for i in range(nb):
            valeur = int(volume * math.sin(2 * math.pi * 440 * i / frequence))
            echantillons += valeur.to_bytes(2, "little", signed=True) * canaux
        wav.writeframes(bytes(echantillons))
    return tampon.getvalue()


def envoyer(client, document, audio=None, **champs):
    donnees = {"langue": "fr", **champs}
    if audio is not None:
        donnees["audio"] = io.BytesIO(audio)
        donnees["audio"].name = "morceau.wav"
    return client.post(
        f"/api/v1.0/dssn/documents/{document.id}/dictee/", donnees, format="multipart"
    )


@pytest.fixture(autouse=True)
def reglages_dictee(settings):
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


@pytest.fixture
def editeur():
    utilisateur = factories.UserFactory()
    document = factories.DocumentFactory(users=[(utilisateur, "editor")])
    client = APIClient()
    client.force_login(utilisateur)
    return client, utilisateur, document


@pytest.fixture
def albert():
    with mock.patch("dssn_docs.dictee.OpenAI") as classe:
        classe.return_value.audio.transcriptions.create.return_value = mock.Mock(
            text="  Le comité a validé   le budget. "
        )
        yield classe.return_value.audio.transcriptions.create


# --- Configuration ---------------------------------------------------------


def test_config_dictee_active():
    reponse = APIClient().get("/api/v1.0/dssn/config/")
    assert reponse.status_code == 200
    assert reponse.json()["dictee"] == {
        "active": True,
        "langues": ["fr"],
        "partie_max_secondes": 120,
        "morceau_max_secondes": 30,
    }


def test_config_dictee_eteinte_par_defaut(settings):
    settings.DSSN_DICTEE_ENABLED = False
    reponse = APIClient().get("/api/v1.0/dssn/config/")
    assert reponse.json()["dictee"]["active"] is False
    assert reponse.json()["dictee"]["langues"] == []


def test_reglage_eteint_par_defaut(monkeypatch):
    """Sans variable d'environnement, la dictée est éteinte.

    La configuration de dev l'allume : on retire ces variables avant de lire
    les valeurs (django-configurations lit l'environnement à la création).
    """
    from dssn_docs import settings as reglages_dssn  # pylint: disable=import-outside-toplevel

    for nom in (
        "DSSN_DICTEE_ENABLED",
        "DSSN_DICTEE_PARTIE_MAX_SECONDES",
        "DSSN_DICTEE_QUOTA_MINUTES_HEURE",
    ):
        monkeypatch.delenv(nom, raising=False)
    reglages = reglages_dssn._reglages_dssn()  # pylint: disable=protected-access
    assert reglages["DSSN_DICTEE_ENABLED"] is False
    assert reglages["DSSN_DICTEE_PARTIE_MAX_SECONDES"] == 120
    assert reglages["DSSN_DICTEE_QUOTA_MINUTES_HEURE"] == 30


def test_url_origine_toujours_servies():
    assert APIClient().get("/api/v1.0/config/").status_code == 200


# --- Droits ------------------------------------------------------------------


def test_dictee_eteinte_404(settings, editeur, albert):
    settings.DSSN_DICTEE_ENABLED = False
    client, _, document = editeur
    assert envoyer(client, document, faire_wav()).status_code == 404
    albert.assert_not_called()


def test_dictee_anonyme_refusee(albert):
    document = factories.DocumentFactory(link_reach="public", link_role="editor")
    reponse = envoyer(APIClient(), document, faire_wav())
    assert reponse.status_code == 401
    albert.assert_not_called()


def test_dictee_sans_acces_404(albert):
    client = APIClient()
    client.force_login(factories.UserFactory())
    document = factories.DocumentFactory(link_reach="restricted")
    assert envoyer(client, document, faire_wav()).status_code == 404
    albert.assert_not_called()


def test_dictee_lecteur_refusee(albert):
    utilisateur = factories.UserFactory()
    document = factories.DocumentFactory(users=[(utilisateur, "reader")])
    client = APIClient()
    client.force_login(utilisateur)
    assert envoyer(client, document, faire_wav()).status_code == 403
    albert.assert_not_called()


# --- Contrôle de l'audio ---------------------------------------------------


def test_dictee_sans_audio(editeur):
    client, _, document = editeur
    assert envoyer(client, document).status_code == 400


def test_dictee_pas_un_wav(editeur, albert):
    client, _, document = editeur
    reponse = envoyer(client, document, b"pas de l'audio")
    assert reponse.status_code == 400
    albert.assert_not_called()


def test_dictee_stereo_refusee(editeur, albert):
    client, _, document = editeur
    assert envoyer(client, document, faire_wav(canaux=2)).status_code == 400


def test_dictee_morceau_trop_long(settings, editeur, albert):
    settings.DSSN_DICTEE_MORCEAU_MAX_SECONDES = 3
    client, _, document = editeur
    reponse = envoyer(client, document, faire_wav(secondes=5))
    assert reponse.status_code == 400
    assert "trop long" in reponse.json()["detail"]
    albert.assert_not_called()


def test_dictee_langue_non_disponible(editeur, albert):
    client, _, document = editeur
    assert envoyer(client, document, faire_wav(), langue="wo").status_code == 400


def test_dictee_silence_sans_appel(editeur, albert):
    client, utilisateur, document = editeur
    reponse = envoyer(client, document, faire_wav(volume=0))
    assert reponse.status_code == 200
    assert reponse.json()["texte"] == ""
    albert.assert_not_called()
    assert dictee.quota_restant(utilisateur.pk)["heure"] == 30 * 60


# --- Transcription -----------------------------------------------------------


def test_dictee_succes(editeur, albert):
    client, utilisateur, document = editeur
    reponse = envoyer(
        client, document, faire_wav(secondes=4), contexte="Procès-verbal du conseil."
    )
    assert reponse.status_code == 200
    corps = reponse.json()
    assert corps["texte"] == "Le comité a validé le budget."
    assert corps["duree"] == 4.0
    assert corps["quota"]["heure"] == 30 * 60 - 4
    arguments = albert.call_args.kwargs
    assert arguments["model"] == "whisper-large-v3"
    assert arguments["language"] == "fr"
    assert arguments["prompt"] == "Procès-verbal du conseil."
    assert arguments["file"][2] == "audio/wav"
    assert dictee.quota_restant(utilisateur.pk)["jour"] == 120 * 60 - 4


def test_dictee_contexte_tronque(editeur, albert):
    client, _, document = editeur
    envoyer(client, document, faire_wav(), contexte="x" * 1000)
    assert len(albert.call_args.kwargs["prompt"]) == dictee.CONTEXTE_MAX


def test_dictee_hallucination_filtree(editeur, albert):
    albert.return_value = mock.Mock(text=" Sous-titrage ST' 501")
    client, _, document = editeur
    assert envoyer(client, document, faire_wav()).json()["texte"] == ""


def test_dictee_fournisseur_en_panne(editeur, albert):
    albert.side_effect = RuntimeError("panne")
    client, utilisateur, document = editeur
    reponse = envoyer(client, document, faire_wav())
    assert reponse.status_code == 502
    # Un échec n'est pas décompté.
    assert dictee.quota_restant(utilisateur.pk)["heure"] == 30 * 60


# --- Quotas en minutes d'audio --------------------------------------------


def test_quota_heure_depasse(settings, editeur, albert):
    settings.DSSN_DICTEE_QUOTA_MINUTES_HEURE = 1
    client, _, document = editeur
    for _ in range(2):
        assert envoyer(client, document, faire_wav(secondes=25)).status_code == 200
    reponse = envoyer(client, document, faire_wav(secondes=25))
    assert reponse.status_code == 429
    assert reponse.json()["periode"] == "heure"
    assert int(reponse["Retry-After"]) > 0
    assert albert.call_count == 2


def test_quota_par_agent(settings, albert):
    settings.DSSN_DICTEE_QUOTA_MINUTES_HEURE = 1
    for _ in range(2):
        utilisateur = factories.UserFactory()
        document = factories.DocumentFactory(users=[(utilisateur, "editor")])
        client = APIClient()
        client.force_login(utilisateur)
        assert envoyer(client, document, faire_wav(secondes=25)).status_code == 200
        assert envoyer(client, document, faire_wav(secondes=25)).status_code == 200


def test_quota_change_de_tranche():
    dictee.decompter(1, 1800, maintenant=3600 * 10 + 5)
    assert dictee.quota_restant(1, maintenant=3600 * 10 + 6)["heure"] == 0
    assert dictee.quota_restant(1, maintenant=3600 * 11 + 1)["heure"] == 1800


def test_dictee_n_appelle_pas_les_limites_de_l_ia(editeur, albert):
    """Dix morceaux d'affilée passent : la limite IA (3/min) ne s'applique pas."""
    client, _, document = editeur
    for _ in range(10):
        assert envoyer(client, document, faire_wav(secondes=1)).status_code == 200
