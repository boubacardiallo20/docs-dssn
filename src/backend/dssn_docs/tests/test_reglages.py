"""Tests de la page « Réglages de l'instance » (admin DSSN)."""

from django.contrib.auth.models import Permission

import pytest

from core import factories

from dssn_docs.reglages import MASQUE, categorie, lister_reglages, masquer

pytestmark = pytest.mark.django_db

URL = "/admin/dssn_docs/reglage/"


def test_reglages_app_installee(settings):
    """dssn_docs.settings ajoute l'application aux réglages d'origine."""
    assert "dssn_docs" in settings.INSTALLED_APPS
    assert "core" in settings.INSTALLED_APPS


@pytest.mark.parametrize(
    "nom,valeur,attendu",
    [
        ("OPENAI_SDK_API_KEY", "sk-abc", MASQUE),
        ("SECRET_KEY", "xyz", MASQUE),
        ("OPENAI_SDK_API_KEY", None, None),
        ("OIDC_STORE_REFRESH_TOKEN", True, True),
        ("JWT_TOKEN_LIFETIME", 3600, 3600),
        ("AI_MODEL", "gemma", "gemma"),
        ("CELERY_BROKER_URL", "redis://u:p@redis:6379/0", "redis://••••@redis:6379/0"),
    ],
)
def test_reglages_masquer_valeur(nom, valeur, attendu):
    """Les secrets textuels sont masqués, le reste est conservé."""
    assert masquer(valeur, nom) == attendu


def test_reglages_masquer_imbrique():
    """Le masquage descend dans les dictionnaires et les listes."""
    bases = {"default": {"NAME": "impress", "PASSWORD": "pass", "HOST": "db"}}
    assert masquer(bases, "DATABASES") == {
        "default": {"NAME": "impress", "PASSWORD": MASQUE, "HOST": "db"}
    }


def test_reglages_categorie():
    """Les réglages sont rangés par préfixe."""
    assert categorie("AI_MODEL") == "Intelligence artificielle"
    assert categorie("FRONTEND_THEME") == "Apparence et interface"
    assert categorie("QUELQUE_CHOSE") == "Autres"


def test_reglages_recherche(settings):
    """La recherche ne garde que les noms qui contiennent le texte."""
    settings.AI_MODEL = "gemma"
    noms = [l.nom for _, lignes in lister_reglages("ai_model") for l in lignes]
    assert noms == ["AI_MODEL"]


def test_reglages_page_anonyme(client):
    """Un visiteur non connecté est renvoyé vers la connexion."""
    reponse = client.get(URL)
    assert reponse.status_code == 302


def test_reglages_page_staff_sans_permission(client):
    """Un membre du staff sans la permission n'a pas accès."""
    client.force_login(factories.UserFactory(is_staff=True))
    assert client.get(URL).status_code == 403


def test_reglages_page_staff_avec_permission(client):
    """La permission view_reglage suffit à un membre du staff."""
    utilisateur = factories.UserFactory(is_staff=True)
    utilisateur.user_permissions.add(
        Permission.objects.get(
            codename="view_reglage", content_type__app_label="dssn_docs"
        )
    )
    client.force_login(utilisateur)
    assert client.get(URL).status_code == 200


def test_reglages_page_superutilisateur_secrets_masques(client, settings):
    """La page s'affiche et ne contient jamais la valeur d'un secret."""
    settings.OPENAI_SDK_API_KEY = "sk-ne-doit-pas-apparaitre"
    settings.AI_MODEL = "modele-de-test"
    client.force_login(factories.UserFactory(is_staff=True, is_superuser=True))

    reponse = client.get(URL)

    assert reponse.status_code == 200
    contenu = reponse.content.decode()
    assert "Réglages de l" in contenu
    assert "modele-de-test" in contenu
    assert "OPENAI_SDK_API_KEY" in contenu
    assert "sk-ne-doit-pas-apparaitre" not in contenu


def test_reglages_lecture_seule(client):
    """Ajout, modification et suppression sont impossibles."""
    client.force_login(factories.UserFactory(is_staff=True, is_superuser=True))
    assert client.get(URL + "add/").status_code in (302, 403)


def test_reglages_variables_env_lues_dans_le_code_amont():
    """Les noms de variables viennent du code d'origine, préfixes compris."""
    from dssn_docs.reglages import variables_env  # noqa: PLC0415  # pylint: disable=import-outside-toplevel

    correspondances = variables_env()
    assert correspondances["AI_MODEL"] == ("AI_MODEL",)
    assert "DJANGO_EMAIL_HOST" in correspondances["EMAIL_HOST"]
    assert "DB_NAME" in correspondances["DATABASES"]
    # Ancien nom toujours accepté par compatibilité
    assert "AI_API_KEY" in correspondances["OPENAI_SDK_API_KEY"]


def test_reglages_badge_env_via_variable(monkeypatch):
    """Un réglage rempli par une variable au nom différent est marqué « env »."""
    monkeypatch.setenv("DJANGO_EMAIL_HOST", "smtp.exemple.sn")
    ligne = next(
        l
        for _, lignes in lister_reglages("EMAIL_HOST")
        for l in lignes
        if l.nom == "EMAIL_HOST"
    )
    assert ligne.depuis_env
    assert "DJANGO_EMAIL_HOST" in ligne.variables
