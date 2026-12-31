import pytest

from apps.recipes.models import Ingredient

URL = "/api/v1/ingredients/"


@pytest.fixture
def honey(db):
    return Ingredient.objects.create(name="Test Honey", type=Ingredient.TYPE_HONEY)


class TestIngredientApi:
    @pytest.mark.parametrize("method", ["get", "post"])
    def test_requires_auth(self, api_client, db, method):
        r = getattr(api_client, method)(URL, {"name": "Nope"}, format="json")
        assert r.status_code == 401
        assert not Ingredient.objects.filter(name="Nope").exists()

    @pytest.mark.parametrize("method", ["get", "post"])
    def test_requires_approval(self, api_client, user, method):
        api_client.force_authenticate(user=user)
        r = getattr(api_client, method)(URL, {"name": "Nope"}, format="json")
        assert r.status_code == 403
        assert not Ingredient.objects.filter(name="Nope").exists()

    def test_list_is_unpaginated_all_ingredients_in_model_order(
        self, auth_api_client, other_user
    ):
        for i in range(25):
            Ingredient.objects.create(
                name=f"Bulk {i:02d}", type=Ingredient.TYPE_ADDITIVE, user=other_user
            )
        r = auth_api_client.get(URL)
        assert r.status_code == 200
        assert r.json() == [
            {"id": i.id, "name": i.name, "type": i.type}
            for i in Ingredient.objects.all()
        ]
        assert len(r.json()) >= 25

    def test_create_strips_name_and_assigns_user(self, auth_api_client, user):
        r = auth_api_client.post(
            URL, {"name": "  Cinnamon Stick  ", "type": "yeast"}, format="json"
        )
        assert r.status_code == 201
        obj = Ingredient.objects.get(name="Cinnamon Stick")
        assert obj.user == user
        assert r.json() == {"id": obj.id, "name": "Cinnamon Stick", "type": "yeast"}

    def test_type_defaults_to_additive(self, auth_api_client):
        r = auth_api_client.post(URL, {"name": "Mystery Spice"}, format="json")
        assert r.status_code == 201
        assert r.json()["type"] == "additive"

    @pytest.mark.parametrize("name", ["Test Honey", "  tEST hONEY "])
    def test_existing_name_is_returned_unchanged(self, auth_api_client, honey, name):
        count = Ingredient.objects.count()
        r = auth_api_client.post(URL, {"name": name, "type": "yeast"}, format="json")
        assert r.status_code == 200
        assert r.json() == {"id": honey.id, "name": "Test Honey", "type": "honey"}
        assert Ingredient.objects.count() == count

    @pytest.mark.parametrize(
        "payload",
        [
            {},
            {"name": ""},
            {"name": "   "},
            {"name": "x" * 101},
            {"name": "Fine", "type": "fruit"},
        ],
    )
    def test_invalid_input(self, auth_api_client, payload):
        count = Ingredient.objects.count()
        r = auth_api_client.post(URL, payload, format="json")
        assert r.status_code == 400
        assert Ingredient.objects.count() == count

    @pytest.mark.parametrize("method", ["put", "patch", "delete"])
    def test_no_update_or_delete(self, auth_api_client, honey, method):
        assert getattr(auth_api_client, method)(URL).status_code == 405
        r = getattr(auth_api_client, method)(f"{URL}{honey.id}/")
        assert r.status_code == 404
