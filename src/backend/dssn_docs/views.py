"""Vues d'API propres à DSSN (préfixe /api/<version>/dssn/)."""

import logging

from django.conf import settings
from django.http import Http404

from rest_framework import parsers, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from core import models

from . import dictee
from .serializers import DicteeSerializer
from .throttling import DicteeThrottle

logger = logging.getLogger(__name__)


class ConfigDssnView(APIView):
    """GET /api/<version>/dssn/config/ : ce que l'interface doit savoir."""

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        """Indique si la dictée est disponible et ses limites."""
        active = dictee.dictee_active()
        return Response(
            {
                "dictee": {
                    "active": active,
                    "langues": list(settings.DSSN_DICTEE_LANGUES) if active else [],
                    "partie_max_secondes": settings.DSSN_DICTEE_PARTIE_MAX_SECONDES,
                    "morceau_max_secondes": settings.DSSN_DICTEE_MORCEAU_MAX_SECONDES,
                }
            }
        )


class DicteeView(APIView):
    """POST /api/<version>/dssn/documents/<id>/dictee/

    Corps multipart : `audio` (WAV), `langue` (ex. « fr »), `contexte`
    (facultatif : la fin du texte déjà dicté, pour garder l'orthographe).
    Réponse : `texte`, `duree` (s), `quota` (secondes restantes).
    """

    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [parsers.MultiPartParser]
    throttle_classes = [DicteeThrottle]

    def _document(self, request, pk):
        """Le document et les droits de l'agent dessus (404 s'il ne le voit pas)."""
        try:
            document = models.Document.objects.get(pk=pk)
        except (models.Document.DoesNotExist, ValueError) as erreur:
            raise Http404 from erreur
        capacites = document.get_abilities(request.user)
        if not capacites.get("retrieve"):
            raise Http404
        return document, capacites

    def post(self, request, pk):
        """Transcrit un morceau de dictée et renvoie le texte."""
        if not dictee.dictee_active():
            raise Http404

        _document, capacites = self._document(request, pk)
        # Même règle que les autres actions d'IA de Docs.
        if not capacites.get("ai_transform"):
            return Response(
                {"detail": "La dictée n'est pas autorisée sur ce document."},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = DicteeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        donnees = serializer.validated_data
        langue = donnees["langue"]

        try:
            morceau = dictee.lire_morceau(donnees["audio"].read())
        except dictee.ErreurAudio as erreur:
            return Response({"detail": str(erreur)}, status=status.HTTP_400_BAD_REQUEST)

        utilisateur = request.user.pk
        if morceau.muet:
            # Rien à transcrire : pas d'appel au fournisseur, pas de quota.
            return Response(
                {
                    "texte": "",
                    "duree": round(morceau.duree, 2),
                    "quota": dictee.quota_restant(utilisateur),
                }
            )

        try:
            dictee.verifier_quota(utilisateur, morceau.duree)
        except dictee.QuotaDepasse as depasse:
            return Response(
                {
                    "detail": (
                        f"Quota de dictée atteint pour cette {depasse.periode}. "
                        "Réessayez plus tard."
                    ),
                    "periode": depasse.periode,
                },
                status=status.HTTP_429_TOO_MANY_REQUESTS,
                headers={"Retry-After": str(depasse.attente)},
            )

        try:
            texte = dictee.transcrire(morceau, langue, donnees["contexte"])
        except Exception:  # pylint: disable=broad-exception-caught
            logger.exception("dictée : échec du fournisseur (user=%s)", utilisateur)
            return Response(
                {"detail": "Le service de transcription ne répond pas."},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        dictee.decompter(utilisateur, morceau.duree)
        logger.info(
            "dictée : user=%s durée=%.1fs caractères=%d",
            utilisateur,
            morceau.duree,
            len(texte),
        )
        return Response(
            {
                "texte": texte,
                "duree": round(morceau.duree, 2),
                "quota": dictee.quota_restant(utilisateur),
            }
        )
