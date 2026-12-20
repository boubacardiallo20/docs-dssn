"""Limites de débit DSSN, sur le modèle de core.api.throttling."""

from rest_framework.throttling import UserRateThrottle


class DicteeThrottle(UserRateThrottle):
    """Nombre de morceaux de dictée par agent (DSSN_DICTEE_THROTTLE_RATE).

    S'ajoute au quota en minutes d'audio (dssn_docs.dictee) : il borne les
    envois répétés, y compris ceux qui ne contiennent que du silence.
    """

    scope = "dssn_dictee"
