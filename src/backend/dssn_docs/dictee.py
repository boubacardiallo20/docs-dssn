"""Dictée vocale : contrôle de l'audio, quotas et transcription.

Le navigateur découpe la dictée aux pauses de la voix et envoie chaque
morceau en WAV (PCM 16 bits, mono). Ici on vérifie le morceau, on décompte
le quota de l'agent en secondes d'audio, puis on demande la transcription
au fournisseur compatible OpenAI configuré pour l'IA (Albert en dev).

Rien n'est conservé : ni l'audio, ni le texte. Les journaux ne notent que
l'utilisateur, la durée et le résultat. Voir dssn/DICTEE.md.
"""

import io
import logging
import math
import re
import time
import wave
from array import array
from dataclasses import dataclass

from django.conf import settings
from django.core.cache import cache

from openai import OpenAI

logger = logging.getLogger(__name__)

# Fréquences d'échantillonnage acceptées (le navigateur envoie du 16 kHz).
FREQUENCES = range(8000, 48001)
# En dessous de ce niveau moyen (sur 32 767), le morceau est considéré muet :
# on ne l'envoie pas au fournisseur, ce qui évite aussi les phrases inventées.
SEUIL_SILENCE = 120
# Longueur max du contexte transmis à Whisper (sa consigne est limitée).
CONTEXTE_MAX = 400
# Phrases que Whisper invente sur du bruit ou de la musique, apprises sur des
# sous-titres de vidéos. Retirées seulement si elles forment TOUT le morceau.
HALLUCINATIONS = [
    re.compile(motif, re.IGNORECASE)
    for motif in (
        r"sous-titr(age|es|é)s?\b.*",
        r".*amara\.org.*",
        r"merci d'avoir regard[ée].*",
        r"abonnez-vous.*",
        r"(\.\s*)+",
        r"\[?(musique|music|applaudissements|rires)\]?\.?",
        r"♪+",
    )
]

# Formules courtes que Whisper invente aussi sur de la musique ou du bruit. Dites
# pour de vrai, elles tiennent dans un morceau court (moins de 3 s, pause
# comprise) : elles ne sont retirées que d'un morceau plus long.
FORMULES = re.compile(
    r"(merci( beaucoup| à tous| à vous)?|au revoir|bonne (journée|soirée))\s*[.!]?",
    re.IGNORECASE,
)
FORMULE_DUREE_MAX = 3.0


class ErreurAudio(ValueError):
    """Le morceau envoyé n'est pas un audio accepté."""


class QuotaDepasse(Exception):
    """L'agent a dépassé son quota de minutes de dictée."""

    def __init__(self, periode, attente):
        super().__init__(periode)
        self.periode = periode
        self.attente = attente


@dataclass
class Morceau:
    """Audio vérifié, prêt à être transcrit."""

    donnees: bytes
    duree: float
    niveau: float

    @property
    def muet(self):
        """Le morceau ne contient que du silence ou un bruit très faible."""
        return self.niveau < SEUIL_SILENCE


def dictee_active():
    """La dictée est allumée et un fournisseur compatible OpenAI est configuré."""
    return bool(
        settings.DSSN_DICTEE_ENABLED
        and settings.AI_FEATURE_ENABLED
        and settings.OPENAI_SDK_BASE_URL
        and settings.OPENAI_SDK_API_KEY
    )


def lire_morceau(donnees: bytes) -> Morceau:
    """Vérifie qu'il s'agit d'un WAV PCM 16 bits mono et mesure sa durée."""
    try:
        with wave.open(io.BytesIO(donnees), "rb") as wav:
            canaux, largeur, frequence, nb = (
                wav.getnchannels(),
                wav.getsampwidth(),
                wav.getframerate(),
                wav.getnframes(),
            )
            echantillons = wav.readframes(nb)
    except (wave.Error, EOFError) as erreur:
        raise ErreurAudio("Le fichier n'est pas un WAV lisible.") from erreur

    if canaux != 1 or largeur != 2 or frequence not in FREQUENCES:
        raise ErreurAudio("Format attendu : WAV PCM 16 bits, mono, 8 à 48 kHz.")
    if nb == 0:
        raise ErreurAudio("Le fichier audio est vide.")

    duree = nb / frequence
    if duree > settings.DSSN_DICTEE_MORCEAU_MAX_SECONDES + 1:
        raise ErreurAudio(
            f"Morceau trop long ({duree:.0f} s, maximum "
            f"{settings.DSSN_DICTEE_MORCEAU_MAX_SECONDES} s)."
        )

    valeurs = array("h")
    valeurs.frombytes(echantillons[: len(echantillons) - len(echantillons) % 2])
    niveau = math.sqrt(sum(v * v for v in valeurs) / len(valeurs)) if valeurs else 0
    return Morceau(donnees=donnees, duree=duree, niveau=niveau)


# --- Quotas en secondes d'audio -------------------------------------------

PERIODES = {"heure": 3600, "jour": 86400}


def _cle(user_id, periode, maintenant):
    tranche = int(maintenant // PERIODES[periode])
    return f"dssn:dictee:{user_id}:{periode}:{tranche}"


def _limites():
    return {
        "heure": settings.DSSN_DICTEE_QUOTA_MINUTES_HEURE * 60,
        "jour": settings.DSSN_DICTEE_QUOTA_MINUTES_JOUR * 60,
    }


def quota_restant(user_id, maintenant=None):
    """Secondes de dictée encore disponibles, par période."""
    maintenant = time.time() if maintenant is None else maintenant
    return {
        periode: max(
            0, limite - float(cache.get(_cle(user_id, periode, maintenant), 0))
        )
        for periode, limite in _limites().items()
    }


def verifier_quota(user_id, duree, maintenant=None):
    """Lève QuotaDepasse si ce morceau ferait dépasser un quota."""
    maintenant = time.time() if maintenant is None else maintenant
    for periode, reste in quota_restant(user_id, maintenant).items():
        if duree > reste:
            taille = PERIODES[periode]
            attente = int(taille - maintenant % taille) + 1
            raise QuotaDepasse(periode, attente)


def decompter(user_id, duree, maintenant=None):
    """Ajoute la durée du morceau aux compteurs de l'agent."""
    maintenant = time.time() if maintenant is None else maintenant
    for periode, taille in PERIODES.items():
        cle = _cle(user_id, periode, maintenant)
        deja = float(cache.get(cle, 0))
        cache.set(cle, deja + duree, timeout=taille)


# --- Transcription ----------------------------------------------------------


def nettoyer(texte: str, duree: float | None = None) -> str:
    """Retire les espaces superflus et les phrases inventées sur du bruit.

    `duree` (secondes d'audio du morceau) permet d'écarter aussi une formule
    courte (« Merci. ») tirée d'un long morceau : c'est alors de la musique ou
    du bruit, pas une phrase dite.
    """
    texte = " ".join((texte or "").split())
    # Comparaison sans apostrophe typographique ni tiret ou puce en tête.
    compare = texte.replace("\u2019", "'").lstrip("-\u2013\u2014\u2022* ")
    if any(motif.fullmatch(compare) for motif in HALLUCINATIONS):
        return ""
    if duree is not None and duree >= FORMULE_DUREE_MAX and FORMULES.fullmatch(compare):
        return ""
    return texte


def transcrire(morceau: Morceau, langue: str, contexte: str = "") -> str:
    """Envoie le morceau au fournisseur et renvoie le texte nettoyé."""
    client = OpenAI(
        base_url=settings.OPENAI_SDK_BASE_URL, api_key=settings.OPENAI_SDK_API_KEY
    )
    options = {}
    if contexte:
        options["prompt"] = contexte[-CONTEXTE_MAX:]
    reponse = client.audio.transcriptions.create(
        model=settings.DSSN_DICTEE_MODEL,
        file=("morceau.wav", morceau.donnees, "audio/wav"),
        language=langue,
        **options,
    )
    return nettoyer(reponse.text, morceau.duree)
