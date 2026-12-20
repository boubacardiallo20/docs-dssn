"""Langues ajoutées au menu « Traduire » de l'IA.

Docs construit la liste des langues de traduction (`core.enums.ALL_LANGUAGES`)
à partir de la liste de Django (`django.conf.global_settings.LANGUAGES`), qui
ne contient pas les langues nationales du Sénégal. On les y ajoute ici, avant
que `core.enums` ne soit importé : sans modifier de fichier d'origine.

Ces langues servent uniquement de *langue cible* pour l'IA. Elles ne
changent pas les langues de l'interface (réglage LANGUAGES de Docs).
Qualité mesurée : voir dssn/PISTES.md (wolof : 7/9 phrases simples en
français → wolof ; relecture par un locuteur indispensable).
"""

from django.conf import global_settings

LANGUES_TRADUCTION = [
    ("wo", "Wolof"),
]


def ajouter_langues_traduction():
    """Ajoute les langues manquantes à la liste globale de Django.

    Doit être appelé avant l'import de `core.enums` (donc depuis le module
    de réglages). Sans effet si la langue y est déjà.
    """
    codes = {code for code, _ in global_settings.LANGUAGES}
    for code, nom in LANGUES_TRADUCTION:
        if code not in codes:
            global_settings.LANGUAGES.append((code, nom))
