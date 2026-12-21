"""Configuration d'apparence DSSN (dssn_docs/theme.json)."""

import json
from pathlib import Path

RACINE = Path(__file__).resolve().parents[2]
AMONT = RACINE / "impress/configuration/theme/default.json"
DSSN = RACINE / "dssn_docs/theme.json"

ICONE = "/assets/dssn/icon-docs.svg"
# Réglages volontairement différents de ceux de Docs.
ADAPTES = {
    "/footer/default/logo/src": ICONE,
    "/home/icon-banner/src": ICONE,
    "/header/icon/src": ICONE,
}


def _reglages(chemin_fichier):
    def parcourir(valeur, chemin=""):
        if isinstance(valeur, dict) and valeur:
            for cle, sous in valeur.items():
                yield from parcourir(sous, f"{chemin}/{cle}")
        else:
            yield chemin, valeur

    return dict(parcourir(json.loads(chemin_fichier.read_text(encoding="utf-8"))))


def test_theme_suit_celui_de_docs():
    """Tout changement de Docs doit être repris, sauf les réglages adaptés."""
    assert _reglages(DSSN) == {**_reglages(AMONT), **ADAPTES}


def test_theme_est_servi_par_la_configuration(client, settings):
    """Le chemin donné en production mène bien à une configuration valide."""
    settings.THEME_CUSTOMIZATION_FILE_PATH = str(DSSN)
    settings.FRONTEND_THEME = "dssn"
    contenu = client.get("/api/v1.0/config/").json()
    assert contenu["FRONTEND_THEME"] == "dssn"
    assert contenu["theme_customization"]["header"]["icon"]["src"] == ICONE
