"""The recipe API stores a unique 0..n-1 order, preserving the submitted order."""
import pytest
from rest_framework.test import APIClient

from apps.recipes.models import Ingredient, Recipe

pytestmark = pytest.mark.django_db


def test_api_renumbers_ingredient_order(user):
    user.is_approved = True
    user.save()
    client = APIClient()
    client.force_authenticate(user=user)
    ids = {n: Ingredient.objects.create(name=n, type='additive').pk for n in 'ABCD'}
    rows = [('A', 5), ('B', 0), ('C', 5), ('D', 0)]
    payload = {
        'name': 'API Mead', 'batch_size': '1.0', 'instructions': 'Mix.',
        'recipe_ingredients': [
            {'ingredient_id': ids[n], 'quantity': '1', 'order': o} for n, o in rows
        ],
    }

    def stored(pk):
        qs = Recipe.objects.get(pk=pk).recipeingredient_set.order_by('order', 'id')
        return [(ri.ingredient.name, ri.order) for ri in qs]

    response = client.post('/api/v1/recipes/', payload, format='json')
    assert response.status_code == 201, response.data
    pk = response.data['id']
    assert stored(pk) == [('B', 0), ('D', 1), ('A', 2), ('C', 3)]

    payload['recipe_ingredients'] = [
        {'ingredient_id': ids[n], 'quantity': '1'} for n in 'CAB'
    ]
    response = client.put(f'/api/v1/recipes/{pk}/', payload, format='json')
    assert response.status_code == 200, response.data
    assert stored(pk) == [('C', 0), ('A', 1), ('B', 2)]
