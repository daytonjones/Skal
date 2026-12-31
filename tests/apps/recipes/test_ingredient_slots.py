"""Web create/edit must not rely on ingredient order meaning honey/water/yeast."""
from html.parser import HTMLParser

import pytest
from django.urls import reverse

from apps.recipes.models import Ingredient, Recipe, RecipeIngredient

pytestmark = pytest.mark.django_db


class _FormFields(HTMLParser):
    """Collects what a browser would submit from the rendered recipe form."""

    def __init__(self):
        super().__init__()
        self.data = {}
        self._textarea = None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        name = a.get('name')
        if tag == 'textarea' and name:
            self._textarea = name
            self.data[name] = ''
        elif tag == 'input' and name and name != 'csrfmiddlewaretoken':
            if a.get('type') == 'checkbox':
                if 'checked' in a:
                    self.data[name] = a.get('value', 'on')
            else:
                self.data[name] = a.get('value') or ''

    def handle_endtag(self, tag):
        if tag == 'textarea':
            self._textarea = None

    def handle_data(self, data):
        if self._textarea:
            self.data[self._textarea] += data


def rendered_form(client, recipe):
    response = client.get(reverse('recipes:edit', kwargs={'pk': recipe.pk}))
    assert response.status_code == 200
    parser = _FormFields()
    # The page has other forms (nav/logout); only parse the recipe one.
    html = response.content.decode()
    start = html.index('<div class="detail-panel">')
    parser.feed(html[start:html.index('</form>', start)])
    return parser.data


def submit(client, recipe, data):
    return client.post(reverse('recipes:edit', kwargs={'pk': recipe.pk}), data)


def make(user, *rows):
    """rows are (name, type, quantity, order)."""
    recipe = Recipe.objects.create(
        user=user, name='Mead', batch_size='5.0', instructions='Mix.'
    )
    for name, type_, quantity, order in rows:
        ingredient, _ = Ingredient.objects.get_or_create(
            name=name, defaults={'type': type_}
        )
        RecipeIngredient.objects.create(
            recipe=recipe, ingredient=ingredient, quantity=quantity, order=order
        )
    return recipe


def snapshot(recipe):
    return sorted(
        (ri.pk, ri.ingredient.name, ri.quantity)
        for ri in recipe.recipeingredient_set.all()
    )


def ordered(recipe):
    return [
        (ri.ingredient.name, ri.quantity, ri.order)
        for ri in recipe.recipeingredient_set.order_by('order', 'id')
    ]


def extra_names(data):
    return [
        v for k, v in data.items()
        if k.endswith('-ingredient_name') and '__prefix__' not in k and v
    ]


def row_prefix(data, name):
    key = next(k for k, v in data.items() if k.endswith('-ingredient_name') and v == name)
    return key[: -len('-ingredient_name')]


def create_post(**extra):
    data = {
        'name': 'Web Mead', 'batch_size': '5.0', 'instructions': 'Mix.',
        'honey': 'Clover', 'honey_quantity': '15.0',
        'water': 'Water', 'water_quantity': '5.0',
        'yeast': 'EC-1118', 'yeast_quantity': '1 packet',
        'recipeingredient_set-TOTAL_FORMS': '2',
        'recipeingredient_set-INITIAL_FORMS': '0',
        'recipeingredient_set-0-ingredient_name': 'Pectic Enzyme',
        'recipeingredient_set-0-quantity': '1 tsp',
        'recipeingredient_set-1-ingredient_name': 'Oak Chips',
        'recipeingredient_set-1-quantity': '2 oz',
    }
    data.update(extra)
    return data


def test_web_create_gives_every_row_a_unique_order(auth_client):
    assert auth_client.post(reverse('recipes:create'), create_post()).status_code == 302
    recipe = Recipe.objects.get(name='Web Mead')
    assert [(n, o) for n, _, o in ordered(recipe)] == [
        ('Clover', 0), ('Water', 1), ('EC-1118', 2), ('Pectic Enzyme', 3), ('Oak Chips', 4),
    ]


@pytest.mark.parametrize('field', [
    'honey', 'honey_quantity', 'water', 'water_quantity', 'yeast', 'yeast_quantity',
])
def test_primary_fields_stay_required_on_create(auth_client, field):
    response = auth_client.post(reverse('recipes:create'), create_post(**{field: ''}))
    assert response.status_code == 200
    assert field in response.context['form'].errors


def test_web_created_recipe_with_extras_survives_edit(auth_client):
    auth_client.post(reverse('recipes:create'), create_post())
    recipe = Recipe.objects.get(name='Web Mead')
    before = snapshot(recipe)
    data = rendered_form(auth_client, recipe)
    assert extra_names(data) == ['Pectic Enzyme', 'Oak Chips']
    assert submit(auth_client, recipe, data).status_code == 302
    assert snapshot(recipe) == before


LEGACY_ALL_ZERO = [
    ('Clover', 'honey', '15.0 lbs', 0),
    ('Water', 'additive', '5.0 gal', 1),
    ('EC-1118', 'yeast', '1 packet', 2),
    ('Pectic Enzyme', 'additive', '1 tsp', 0),
    ('Oak Chips', 'additive', '2 oz', 0),
]


def test_duplicate_orders_edit_without_migration(auth_client, user):
    recipe = make(user, *LEGACY_ALL_ZERO)
    before = snapshot(recipe)
    data = rendered_form(auth_client, recipe)
    assert (data['honey'], data['water'], data['yeast']) == ('Clover', 'Water', 'EC-1118')
    assert extra_names(data) == ['Pectic Enzyme', 'Oak Chips']
    assert submit(auth_client, recipe, data).status_code == 302
    assert snapshot(recipe) == before
    assert [o for _, _, o in ordered(recipe)] == [0, 1, 2, 3, 4]


def test_slots_are_assigned_by_identity_not_position(auth_client, user):
    recipe = make(
        user,
        ('Watermelon', 'additive', '2', 0),
        ('EC-1118', 'yeast', 'half a packet', 1),
        ('Spring Water', 'additive', '4', 2),
        ('Clover', 'honey', '12', 3),
    )
    before = snapshot(recipe)
    data = rendered_form(auth_client, recipe)
    assert (data['honey'], data['honey_quantity']) == ('Clover', '12')
    assert (data['water'], data['water_quantity']) == ('Spring Water', '4')
    assert (data['yeast'], data['yeast_quantity']) == ('EC-1118', 'half a packet')
    assert extra_names(data) == ['Watermelon']
    assert submit(auth_client, recipe, data).status_code == 302
    # Unchanged quantities keep their exact text (no unit gets appended).
    assert snapshot(recipe) == before
    assert [n for n, _, _ in ordered(recipe)] == [
        'Clover', 'Spring Water', 'EC-1118', 'Watermelon',
    ]


def test_unrepresentable_quantities_are_listed_as_extras(auth_client, user):
    recipe = make(
        user,
        ('Clover', 'honey', '3 pounds', 0),
        ('Buckwheat', 'honey', '2.25 lbs', 1),
        ('Water', 'additive', 'top up', 2),
        ('EC-1118', 'yeast', '', 3),
    )
    before = snapshot(recipe)
    data = rendered_form(auth_client, recipe)
    assert (data['honey'], data['water'], data['yeast']) == ('', '', '')
    assert extra_names(data) == ['Clover', 'Buckwheat', 'Water', 'EC-1118']
    assert submit(auth_client, recipe, data).status_code == 302
    assert snapshot(recipe) == before


def test_first_fitting_honey_takes_the_slot(auth_client, user):
    recipe = make(
        user,
        ('Buckwheat', 'honey', '3 pounds', 0),
        ('Clover', 'honey', '12 lbs', 1),
        ('Orange Blossom', 'honey', '2 lbs', 2),
    )
    data = rendered_form(auth_client, recipe)
    assert data['honey'] == 'Clover'
    assert extra_names(data) == ['Buckwheat', 'Orange Blossom']


def test_primary_edits_update_the_same_rows(auth_client, user):
    recipe = make(user, *LEGACY_ALL_ZERO)
    pks = {ri.ingredient.name: ri.pk for ri in recipe.recipeingredient_set.all()}
    data = rendered_form(auth_client, recipe)
    data.update(honey_quantity='18.0', yeast='71B')
    assert submit(auth_client, recipe, data).status_code == 302
    assert RecipeIngredient.objects.get(pk=pks['Clover']).quantity == '18.0 lbs'
    yeast = RecipeIngredient.objects.get(pk=pks['EC-1118'])
    assert (yeast.ingredient.name, yeast.quantity) == ('71B', '1 packet')
    assert recipe.recipeingredient_set.count() == 5


def test_extra_rows_can_be_edited_deleted_and_added(auth_client, user):
    recipe = make(user, *LEGACY_ALL_ZERO)
    data = rendered_form(auth_client, recipe)
    data[row_prefix(data, 'Pectic Enzyme') + '-quantity'] = '2 tsp'
    data[row_prefix(data, 'Oak Chips') + '-DELETE'] = 'on'
    # The blank row the formset renders, then one more as static/js/recipes.js adds it.
    total = int(data['recipeingredient_set-TOTAL_FORMS'])
    data[f'recipeingredient_set-{total - 1}-ingredient_name'] = 'Raisins'
    data[f'recipeingredient_set-{total - 1}-quantity'] = '10'
    data.update({
        f'recipeingredient_set-{total}-ingredient_name': 'Tannin',
        f'recipeingredient_set-{total}-quantity': '1/4 tsp',
        f'recipeingredient_set-{total}-id': '',
        f'recipeingredient_set-{total}-recipe': '',
        'recipeingredient_set-TOTAL_FORMS': str(total + 1),
    })
    assert submit(auth_client, recipe, data).status_code == 302
    assert ordered(recipe) == [
        ('Clover', '15.0 lbs', 0), ('Water', '5.0 gal', 1), ('EC-1118', '1 packet', 2),
        ('Pectic Enzyme', '2 tsp', 3), ('Raisins', '10', 4), ('Tannin', '1/4 tsp', 5),
    ]


def test_missing_slots_are_optional_on_edit(auth_client, user):
    recipe = make(user, ('Clover', 'honey', '12 lbs', 1))
    data = rendered_form(auth_client, recipe)
    assert submit(auth_client, recipe, data).status_code == 302
    assert [(n, q) for n, q, _ in ordered(recipe)] == [('Clover', '12 lbs')]


def test_filling_a_missing_slot_adds_a_row(auth_client, user):
    recipe = make(user, ('Clover', 'honey', '12 lbs', 1))
    data = rendered_form(auth_client, recipe)
    data.update(water='Water', water_quantity='4.0')
    assert submit(auth_client, recipe, data).status_code == 302
    assert ordered(recipe) == [('Clover', '12 lbs', 0), ('Water', '4.0 gal', 1)]


@pytest.mark.parametrize('filled,missing', [
    ({'water': 'Water'}, 'water_quantity'),
    ({'water_quantity': '4'}, 'water'),
    ({'yeast': 'EC-1118'}, 'yeast_quantity'),
    ({'yeast_quantity': '1 packet'}, 'yeast'),
])
def test_half_filled_optional_slot_is_an_error(auth_client, user, filled, missing):
    recipe = make(user, ('Clover', 'honey', '12 lbs', 0))
    data = rendered_form(auth_client, recipe)
    data.update(filled)
    response = submit(auth_client, recipe, data)
    assert response.status_code == 200
    assert missing in response.context['form'].errors
    assert recipe.recipeingredient_set.count() == 1


@pytest.mark.parametrize('field', ['honey', 'honey_quantity'])
def test_assigned_slot_stays_required_on_edit(auth_client, user, field):
    recipe = make(user, ('Clover', 'honey', '12 lbs', 0))
    data = rendered_form(auth_client, recipe)
    data[field] = ''
    response = submit(auth_client, recipe, data)
    assert response.status_code == 200
    assert field in response.context['form'].errors


def test_changing_only_an_extra_quantity_keeps_its_ingredient(auth_client, user):
    # Names are unique case-sensitively, so two case variants can exist.
    Ingredient.objects.create(name='oak chips', type='additive')
    recipe = make(user, ('Oak Chips', 'additive', '2 oz', 0))
    data = rendered_form(auth_client, recipe)
    data[row_prefix(data, 'Oak Chips') + '-quantity'] = '3 oz'
    assert submit(auth_client, recipe, data).status_code == 302
    assert [(n, q) for n, q, _ in ordered(recipe)] == [('Oak Chips', '3 oz')]
