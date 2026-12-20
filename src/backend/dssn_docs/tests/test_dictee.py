"""Tests de la dictée vocale (fournisseur simulé, aucun appel réseau)."""

import io
import wave
from unittest import mock

import pytest
from rest_framework.test import APIClient

from core import factories

from dssn_docs import dictee
from dssn_docs import settings as reglages_dssn
from dssn_docs.tests.conftest import faire_wav

pytestmark = [pytest.mark.django_db, pytest.mark.usefixtures("reglages_dictee")]


def envoyer(client, document, audio=None, **champs):
    """Envoie un morceau de dictée comme le navigateur."""
    donnees = {"langue": "fr", **champs}
    if audio is not None:
        donnees["audio"] = io.BytesIO(audio)
        donnees["audio"].name = "morceau.wav"
    return client.post(
        f"/api/v1.0/dssn/documents/{document.id}/dictee/", donnees, format="multipart"
    )


# --- Configuration ---------------------------------------------------------


def test_config_dictee_active():
    """La configuration DSSN annonce la dictée et ses limites."""
    reponse = APIClient().get("/api/v1.0/dssn/config/")
    assert reponse.status_code == 200
    assert reponse.json()["dictee"] == {
        "active": True,
        "langues": ["fr"],
        "partie_max_secondes": 120,
        "morceau_max_secondes": 30,
    }


def test_config_dictee_eteinte(settings):
    """Interrupteur éteint : la configuration le dit, sans langue."""
    settings.DSSN_DICTEE_ENABLED = False
    reponse = APIClient().get("/api/v1.0/dssn/config/")
    assert reponse.json()["dictee"]["active"] is False
    assert reponse.json()["dictee"]["langues"] == []


def test_config_dictee_sans_fournisseur_openai(settings):
    """Sans fournisseur compatible OpenAI, la dictée n'est pas disponible."""
    settings.OPENAI_SDK_BASE_URL = None
    assert APIClient().get("/api/v1.0/dssn/config/").json()["dictee"]["active"] is False


def test_reglage_eteint_par_defaut(monkeypatch):
    """Sans variable d'environnement, la dictée est éteinte.

    La configuration de dev l'allume : on retire ces variables avant de lire
    les valeurs (django-configurations lit l'environnement à la création).
    """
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
    """Les URL d'origine restent servies à côté des routes DSSN."""
    assert APIClient().get("/api/v1.0/config/").status_code == 200


# --- Droits ------------------------------------------------------------------


def test_dictee_eteinte_404(settings, editeur, albert):
    """Interrupteur éteint : la route n'existe pas pour l'agent."""
    settings.DSSN_DICTEE_ENABLED = False
    client, _, document = editeur
    assert envoyer(client, document, faire_wav()).status_code == 404
    albert.assert_not_called()


def test_dictee_anonyme_refusee(albert):
    """Un visiteur non connecté ne peut pas dicter, même sur un document public."""
    document = factories.DocumentFactory(link_reach="public", link_role="editor")
    assert envoyer(APIClient(), document, faire_wav()).status_code == 401
    albert.assert_not_called()


def test_dictee_sans_acces_404(albert):
    """Un document que l'agent ne voit pas répond 404."""
    client = APIClient()
    client.force_login(factories.UserFactory())
    document = factories.DocumentFactory(link_reach="restricted")
    assert envoyer(client, document, faire_wav()).status_code == 404
    albert.assert_not_called()


def test_dictee_lecteur_refusee(albert):
    """Un simple lecteur n'a pas le droit IA : 403."""
    utilisateur = factories.UserFactory()
    document = factories.DocumentFactory(users=[(utilisateur, "reader")])
    client = APIClient()
    client.force_login(utilisateur)
    assert envoyer(client, document, faire_wav()).status_code == 403
    albert.assert_not_called()


def test_dictee_document_inconnu_404(editeur, albert):
    """Un identifiant de document inconnu répond 404."""
    client, _, _ = editeur
    reponse = client.post(
        "/api/v1.0/dssn/documents/00000000-0000-0000-0000-000000000000/dictee/",
        {"langue": "fr", "audio": io.BytesIO(faire_wav())},
        format="multipart",
    )
    assert reponse.status_code == 404
    albert.assert_not_called()


# --- Contrôle de la requête et de l'audio --------------------------------------


def test_dictee_sans_audio(editeur, albert):
    """Une requête sans fichier audio est refusée."""
    client, _, document = editeur
    assert envoyer(client, document).status_code == 400
    albert.assert_not_called()


def test_dictee_pas_un_wav(editeur, albert):
    """Un fichier qui n'est pas un WAV est refusé."""
    client, _, document = editeur
    assert envoyer(client, document, b"pas de l'audio").status_code == 400
    albert.assert_not_called()


def test_dictee_stereo_refusee(editeur, albert):
    """Le navigateur envoie du mono : un WAV stéréo est refusé."""
    client, _, document = editeur
    assert envoyer(client, document, faire_wav(canaux=2)).status_code == 400
    albert.assert_not_called()


def test_dictee_wav_vide(editeur, albert):
    """Un WAV sans aucun échantillon est refusé."""
    client, _, document = editeur
    assert envoyer(client, document, faire_wav(secondes=0)).status_code == 400
    albert.assert_not_called()


def test_dictee_wav_tronque(editeur, albert):
    """Un WAV coupé dans son en-tête est refusé."""
    client, _, document = editeur
    assert envoyer(client, document, faire_wav()[:30]).status_code == 400
    albert.assert_not_called()


def test_dictee_wav_8_bits_refuse(editeur, albert):
    """Seul le PCM 16 bits est accepté."""
    tampon = io.BytesIO()
    with wave.Wave_write(tampon) as wav:
        wav.setnchannels(1)
        wav.setsampwidth(1)
        wav.setframerate(16000)
        wav.writeframes(bytes([128, 200, 60, 128]) * 4000)
    client, _, document = editeur
    assert envoyer(client, document, tampon.getvalue()).status_code == 400
    albert.assert_not_called()


def test_dictee_wav_48khz_accepte(editeur, albert):
    """Les fréquences courantes des micros (48 kHz) sont acceptées."""
    client, _, document = editeur
    reponse = envoyer(client, document, faire_wav(secondes=2, frequence=48000))
    assert reponse.status_code == 200
    assert reponse.json()["duree"] == 2.0
    albert.assert_called_once()


def test_dictee_morceau_trop_long(settings, editeur, albert):
    """Un morceau plus long que la fenêtre autorisée est refusé."""
    settings.DSSN_DICTEE_MORCEAU_MAX_SECONDES = 3
    client, _, document = editeur
    reponse = envoyer(client, document, faire_wav(secondes=5))
    assert reponse.status_code == 400
    assert "trop long" in reponse.json()["detail"]
    albert.assert_not_called()


def test_dictee_audio_trop_volumineux(editeur, albert):
    """Un fichier trop gros est refusé avant d'être lu."""
    client, _, document = editeur
    with mock.patch("dssn_docs.serializers.TAILLE_MAX", 1000):
        assert envoyer(client, document, faire_wav()).status_code == 400
    albert.assert_not_called()


def test_dictee_langue_non_disponible(editeur, albert):
    """Seules les langues de DSSN_DICTEE_LANGUES peuvent être dictées."""
    client, _, document = editeur
    assert envoyer(client, document, faire_wav(), langue="wo").status_code == 400
    albert.assert_not_called()


def test_dictee_contexte_trop_long_refuse(editeur, albert):
    """Le contexte envoyé à Whisper est borné."""
    client, _, document = editeur
    reponse = envoyer(client, document, faire_wav(), contexte="x" * 2001)
    assert reponse.status_code == 400
    albert.assert_not_called()


# --- Sons particuliers -----------------------------------------------------------


def test_dictee_silence_sans_appel(editeur, albert):
    """Un silence n'est pas envoyé au fournisseur et ne compte pas dans le quota."""
    client, utilisateur, document = editeur
    reponse = envoyer(client, document, faire_wav(volume=0))
    assert reponse.status_code == 200
    assert reponse.json()["texte"] == ""
    albert.assert_not_called()
    assert dictee.quota_restant(utilisateur.pk)["heure"] == 30 * 60


def test_dictee_son_tres_faible_considere_muet(editeur, albert):
    """Sous le seuil (≈ -49 dBFS), rien n'est envoyé au fournisseur."""
    client, _, document = editeur
    assert envoyer(client, document, faire_wav(volume=100)).json()["texte"] == ""
    albert.assert_not_called()


def test_dictee_son_faible_mais_audible_envoye(editeur, albert):
    """Une voix basse (≈ -30 dBFS) reste envoyée."""
    client, _, document = editeur
    assert envoyer(client, document, faire_wav(volume=1000)).status_code == 200
    albert.assert_called_once()


def test_dictee_son_sature_accepte(editeur, albert):
    """Un son saturé (micro trop près) est transmis tel quel."""
    client, _, document = editeur
    assert envoyer(client, document, faire_wav(volume=40000)).status_code == 200
    albert.assert_called_once()


def test_dictee_morceau_tres_court(editeur, albert):
    """Un morceau très court (un mot) est accepté."""
    client, _, document = editeur
    assert envoyer(client, document, faire_wav(secondes=0.1)).status_code == 200
    albert.assert_called_once()


# --- Transcription -----------------------------------------------------------------


def test_dictee_succes(editeur, albert):
    """Cas nominal : texte nettoyé, durée, quota décompté, bon appel au fournisseur."""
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
    """Seule la fin du contexte est transmise à Whisper."""
    client, _, document = editeur
    envoyer(client, document, faire_wav(), contexte="x" * 1000)
    assert len(albert.call_args.kwargs["prompt"]) == dictee.CONTEXTE_MAX


def test_dictee_sans_contexte(editeur, albert):
    """Sans contexte, aucun « prompt » n'est envoyé."""
    client, _, document = editeur
    envoyer(client, document, faire_wav())
    assert "prompt" not in albert.call_args.kwargs


def test_dictee_hallucination_filtree(editeur, albert):
    """Une phrase inventée par Whisper n'est pas renvoyée."""
    albert.return_value = mock.Mock(text=" Sous-titrage ST' 501")
    client, _, document = editeur
    assert envoyer(client, document, faire_wav()).json()["texte"] == ""


def test_dictee_fournisseur_en_panne(editeur, albert):
    """Fournisseur en panne : 502, et rien n'est décompté."""
    albert.side_effect = RuntimeError("panne")
    client, utilisateur, document = editeur
    assert envoyer(client, document, faire_wav()).status_code == 502
    assert dictee.quota_restant(utilisateur.pk)["heure"] == 30 * 60


@pytest.mark.parametrize(
    "invente",
    [
        "Sous-titrage ST' 501",
        "Sous-titres réalisés par la communauté d’Amara.org",
        "Sous-titrage Société Radio-Canada",
        "– Sous-titrage FR 2021",
        "Merci d'avoir regardé cette vidéo !",
        "Abonnez-vous à la chaîne.",
        "...",
        "[Musique]",
        "♪♪",
        "  ",
    ],
)
def test_phrases_inventees_retirees(invente):
    """Les phrases typiques inventées sur du bruit ou de la musique sont retirées."""
    assert dictee.nettoyer(invente) == ""


@pytest.mark.parametrize(
    "vrai",
    [
        "Merci.",
        "Le sous-titrage des vidéos est obligatoire.",
        "La musique de la cérémonie était assurée par l’orchestre.",
        "Point 3 : questions diverses...",
    ],
)
def test_vraies_phrases_conservees(vrai):
    """De vraies phrases proches des phrases inventées sont gardées telles quelles."""
    assert dictee.nettoyer(vrai) == vrai


@pytest.mark.parametrize("formule", ["Merci.", "Merci beaucoup !", "Au revoir."])
def test_formule_seule_sur_long_morceau_retiree(formule):
    """Une formule seule tirée d'un long morceau (musique, bruit) est retirée.

    Cas mesuré : 10 s de musique ont donné « Merci. ».
    """
    assert dictee.nettoyer(formule, duree=10.1) == ""


@pytest.mark.parametrize("formule", ["Merci.", "Merci beaucoup !", "Au revoir."])
def test_formule_dite_sur_morceau_court_gardee(formule):
    """Dite pour de vrai, la formule tient dans un morceau court : elle est gardée."""
    assert dictee.nettoyer(formule, duree=1.8) == formule


def test_formule_dans_une_phrase_gardee():
    """Une phrase qui commence par « Merci » n'est jamais retirée."""
    phrase = "Merci au comité pour son travail."
    assert dictee.nettoyer(phrase, duree=10) == phrase


def test_musique_qui_donne_merci(editeur, albert):
    """Bout à bout : 10 s de son qui reviennent en « Merci. » n'insèrent rien."""
    albert.return_value.text = " Merci. "
    client, _, document = editeur
    reponse = envoyer(client, document, faire_wav(secondes=10))
    assert reponse.status_code == 200
    assert reponse.json()["texte"] == ""


# --- Quotas en minutes d'audio et débit ------------------------------------------


def test_quota_heure_depasse(settings, editeur, albert):
    """Au-delà du quota horaire : 429 avec Retry-After, sans appel au fournisseur."""
    settings.DSSN_DICTEE_QUOTA_MINUTES_HEURE = 1
    client, _, document = editeur
    for _ in range(2):
        assert envoyer(client, document, faire_wav(secondes=25)).status_code == 200
    reponse = envoyer(client, document, faire_wav(secondes=25))
    assert reponse.status_code == 429
    assert reponse.json()["periode"] == "heure"
    assert int(reponse["Retry-After"]) > 0
    assert albert.call_count == 2


def test_quota_jour_depasse(settings, editeur, albert):
    """Le quota journalier s'applique aussi."""
    settings.DSSN_DICTEE_QUOTA_MINUTES_JOUR = 1
    client, _, document = editeur
    for _ in range(2):
        envoyer(client, document, faire_wav(secondes=25))
    reponse = envoyer(client, document, faire_wav(secondes=25))
    assert reponse.status_code == 429
    assert reponse.json()["periode"] == "jour"
    assert albert.call_count == 2


@pytest.mark.usefixtures("albert")
def test_quota_par_agent(settings):
    """Chaque agent a son propre quota."""
    settings.DSSN_DICTEE_QUOTA_MINUTES_HEURE = 1
    for _ in range(2):
        utilisateur = factories.UserFactory()
        document = factories.DocumentFactory(users=[(utilisateur, "editor")])
        client = APIClient()
        client.force_login(utilisateur)
        assert envoyer(client, document, faire_wav(secondes=25)).status_code == 200
        assert envoyer(client, document, faire_wav(secondes=25)).status_code == 200


def test_quota_change_de_tranche():
    """Le compteur repart à zéro à l'heure suivante."""
    dictee.decompter(1, 1800, maintenant=3600 * 10 + 5)
    assert dictee.quota_restant(1, maintenant=3600 * 10 + 6)["heure"] == 0
    assert dictee.quota_restant(1, maintenant=3600 * 11 + 1)["heure"] == 1800


def test_dictee_hors_limites_de_l_ia(editeur, albert):
    """Dix morceaux d'affilée passent : la limite des actions d'IA ne s'applique pas."""
    client, _, document = editeur
    for _ in range(10):
        assert envoyer(client, document, faire_wav(secondes=1)).status_code == 200
    assert albert.call_count == 10


def test_debit_dictee_configure(settings):
    """Le débit de la dictée est déclaré comme les débits d'origine."""
    taux = settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]
    assert taux["dssn_dictee"] == "120/minute"
    assert "user_list_burst" in taux


def test_debit_borne_les_morceaux_muets(editeur, albert):
    """Les silences ne comptent pas dans le quota en minutes, mais dans le débit."""
    client, _, document = editeur
    with mock.patch.dict(
        "dssn_docs.throttling.DicteeThrottle.THROTTLE_RATES",
        {"dssn_dictee": "3/minute"},
    ):
        codes = [
            envoyer(client, document, faire_wav(volume=0)).status_code for _ in range(4)
        ]
    assert codes == [200, 200, 200, 429]
    albert.assert_not_called()
