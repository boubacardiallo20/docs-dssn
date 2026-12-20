"""Langues du menu « Traduire » de l'IA.

Docs construit la liste des langues de traduction (`core.enums.ALL_LANGUAGES`)
à partir de la liste de Django (`django.conf.global_settings.LANGUAGES`,
99 langues). On la remplace ici, avant que `core.enums` ne soit importé,
sans modifier de fichier d'origine :

- on ajoute les langues nationales absentes de Django (wolof) ;
- on ne garde que les langues utiles à l'administration sénégalaise.

Cela ne concerne que la *langue cible* de l'IA. Les langues de l'interface
(réglage LANGUAGES de Docs) ne changent pas.

Qualité mesurée : voir dssn/PISTES.md (wolof : 7/9 phrases simples en
français → wolof ; relecture par un locuteur indispensable).
"""

from django.conf import global_settings

# Langues nationales ajoutées (absentes de la liste de Django).
LANGUES_AJOUTEES = [
    ("wo", "Wolof"),
]

# Langues de Django conservées dans le menu, avec la raison.
LANGUES_CONSERVEES = [
    "fr",  # French : langue officielle
    "ar",  # Arabic : enseignement franco-arabe, courriers religieux, pays arabes, OCI
    # English : Gambie voisine, organisations internationales, bailleurs,
    # États-Unis, Royaume-Uni
    "en",
    "pt",  # Portuguese : Guinée-Bissau et Cap-Vert voisins, Brésil
    "es",  # Spanish : enseigné au Sénégal, Espagne
    "ru",  # Russian : Russie
    "zh-hans",  # Simplified Chinese : Chine
    "de",  # German : Allemagne
    "it",  # Italian : Italie (diaspora)
    "ja",  # Japanese : Japon
    "ko",  # Korean : Corée du Sud
    "tr",  # Turkish : Turquie
    "hi",  # Hindi : Inde
    "sw",  # Swahili : langue de travail de l'Union africaine
]

# Langues de Django retirées du menu (décision du 20/12/2026).
# Pour en réactiver une : la déplacer dans LANGUES_CONSERVEES.
# À supprimer définitivement de ce fichier plus tard.
# LANGUES_RETIREES = [
#   "af",  # Afrikaans
#   "ar-dz",  # Algerian Arabic
#   "ast",  # Asturian
#   "az",  # Azerbaijani
#   "bg",  # Bulgarian
#   "be",  # Belarusian
#   "bn",  # Bengali
#   "br",  # Breton
#   "bs",  # Bosnian
#   "ca",  # Catalan
#   "ckb",  # Central Kurdish (Sorani)
#   "cs",  # Czech
#   "cy",  # Welsh
#   "da",  # Danish
#   "dsb",  # Lower Sorbian
#   "el",  # Greek
#   "en-au",  # Australian English
#   "en-gb",  # British English
#   "eo",  # Esperanto
#   "es-ar",  # Argentinian Spanish
#   "es-co",  # Colombian Spanish
#   "es-mx",  # Mexican Spanish
#   "es-ni",  # Nicaraguan Spanish
#   "es-ve",  # Venezuelan Spanish
#   "et",  # Estonian
#   "eu",  # Basque
#   "fa",  # Persian
#   "fi",  # Finnish
#   "fy",  # Frisian
#   "ga",  # Irish
#   "gd",  # Scottish Gaelic
#   "gl",  # Galician
#   "he",  # Hebrew
#   "hr",  # Croatian
#   "hsb",  # Upper Sorbian
#   "hu",  # Hungarian
#   "hy",  # Armenian
#   "ia",  # Interlingua
#   "id",  # Indonesian
#   "ig",  # Igbo
#   "io",  # Ido
#   "is",  # Icelandic
#   "ka",  # Georgian
#   "kab",  # Kabyle
#   "kk",  # Kazakh
#   "km",  # Khmer
#   "kn",  # Kannada
#   "ky",  # Kyrgyz
#   "lb",  # Luxembourgish
#   "lt",  # Lithuanian
#   "lv",  # Latvian
#   "mk",  # Macedonian
#   "ml",  # Malayalam
#   "mn",  # Mongolian
#   "mr",  # Marathi
#   "ms",  # Malay
#   "my",  # Burmese
#   "nb",  # Norwegian Bokmål
#   "ne",  # Nepali
#   "nl",  # Dutch
#   "nn",  # Norwegian Nynorsk
#   "os",  # Ossetic
#   "pa",  # Punjabi
#   "pl",  # Polish
#   "pt-br",  # Brazilian Portuguese
#   "ro",  # Romanian
#   "sk",  # Slovak
#   "sl",  # Slovenian
#   "sq",  # Albanian
#   "sr",  # Serbian
#   "sr-latn",  # Serbian Latin
#   "sv",  # Swedish
#   "ta",  # Tamil
#   "te",  # Telugu
#   "tg",  # Tajik
#   "th",  # Thai
#   "tk",  # Turkmen
#   "tt",  # Tatar
#   "udm",  # Udmurt
#   "ug",  # Uyghur
#   "uk",  # Ukrainian
#   "ur",  # Urdu
#   "uz",  # Uzbek
#   "vi",  # Vietnamese
#   "zh-hant",  # Traditional Chinese
# ]

# Liste d'origine de Django, gardée pour les tests et pour comparaison.
LANGUES_DJANGO_ORIGINE = list(global_settings.LANGUAGES)


def appliquer_langues_traduction():
    """Remplace la liste globale de Django par la sélection DSSN.

    Doit être appelé avant l'import de `core.enums` (donc depuis le module
    de réglages). Une langue conservée qui n'existerait plus dans Django
    (après une mise à jour) est simplement ignorée ; un test le signale.
    """
    origine = dict(LANGUES_DJANGO_ORIGINE)
    selection = [
        (code, origine[code]) for code in LANGUES_CONSERVEES if code in origine
    ]
    deja = {code for code, _ in selection}
    selection += [(code, nom) for code, nom in LANGUES_AJOUTEES if code not in deja]
    global_settings.LANGUAGES = selection
