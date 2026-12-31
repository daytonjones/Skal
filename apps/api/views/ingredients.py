from rest_framework import generics, permissions
from rest_framework.response import Response

from apps.api.permissions import IsApproved
from apps.api.serializers.recipes import IngredientCreateSerializer, IngredientSerializer
from apps.recipes.models import Ingredient


class IngredientListCreateView(generics.ListCreateAPIView):
    """Shared ingredient list for pickers. Every approved user sees all of it."""

    queryset = Ingredient.objects.all()
    permission_classes = [permissions.IsAuthenticated, IsApproved]
    pagination_class = None

    def get_serializer_class(self):
        if self.request.method == "POST":
            return IngredientCreateSerializer
        return IngredientSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        name = serializer.validated_data["name"]

        ingredient = Ingredient.objects.filter(name__iexact=name).first()
        created = False
        if ingredient is None:
            # get_or_create so a concurrent identical POST doesn't 500.
            ingredient, created = Ingredient.objects.get_or_create(
                name=name,
                defaults={
                    "type": serializer.validated_data["type"],
                    "user": request.user,
                },
            )
        return Response(
            IngredientSerializer(ingredient).data, status=201 if created else 200
        )
