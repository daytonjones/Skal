from datetime import date

import pytest

from apps.batches.models import Batch, TemperatureLog

URL = "/api/v1/temperature-logs/"


def make_batch(owner, **kwargs):
    data = {"name": "Temp Mead", "og": "1.100", "primary_date": date(2026, 1, 1)}
    data.update(kwargs)
    return Batch.objects.create(user=owner, **data)


def log(batch, temp="70.0"):
    return TemperatureLog.objects.create(batch=batch, date=date(2026, 1, 2), temperature=temp)


@pytest.fixture
def batch(db, user):
    return make_batch(user)


@pytest.fixture
def public_batch(db, other_user):
    return make_batch(other_user, name="Public", is_public=True)


@pytest.fixture
def private_batch(db, other_user):
    return make_batch(other_user, name="Private")


class TestTemperatureLogApi:
    def test_requires_auth(self, api_client):
        assert api_client.get(URL).status_code == 401

    def test_unapproved_user_rejected(self, auth_api_client, user):
        user.is_approved = False
        user.save()
        assert auth_api_client.get(URL).status_code in (401, 403)

    def test_create_and_shape(self, auth_api_client, batch):
        r = auth_api_client.post(
            URL,
            {"batch": batch.id, "date": "2026-02-01", "temperature": "68.5", "note": "n"},
            format="json",
        )
        assert r.status_code == 201
        assert r.data == {
            "id": r.data["id"], "batch": batch.id, "date": "2026-02-01",
            "temperature": "68.5", "note": "n",
        }

    def test_out_of_range_is_400(self, auth_api_client, batch):
        r = auth_api_client.post(
            URL, {"batch": batch.id, "date": "2026-02-01", "temperature": "130"}, format="json"
        )
        assert r.status_code == 400

    @pytest.mark.parametrize("fixture", ["public_batch", "private_batch"])
    def test_cannot_create_on_others_batch(self, auth_api_client, request, fixture):
        other = request.getfixturevalue(fixture)
        r = auth_api_client.post(
            URL, {"batch": other.id, "date": "2026-02-01", "temperature": "70"}, format="json"
        )
        assert r.status_code == 400
        assert not TemperatureLog.objects.exists()

    def test_list_is_paginated_filtered_and_scoped(
        self, auth_api_client, batch, public_batch, private_batch
    ):
        mine, public, _ = log(batch), log(public_batch), log(private_batch)
        r = auth_api_client.get(URL)
        assert {i["id"] for i in r.data["results"]} == {mine.id, public.id}
        r = auth_api_client.get(URL, {"batch": batch.id})
        assert [i["id"] for i in r.data["results"]] == [mine.id]
        assert auth_api_client.get(URL, {"batch": "x"}).status_code == 400

    def test_others_logs_read_only_or_hidden(
        self, auth_api_client, public_batch, private_batch
    ):
        public, private = log(public_batch), log(private_batch)
        assert auth_api_client.get(f"{URL}{public.id}/").status_code == 200
        assert auth_api_client.delete(f"{URL}{public.id}/").status_code == 403
        assert auth_api_client.get(f"{URL}{private.id}/").status_code == 404
        assert TemperatureLog.objects.count() == 2

    def test_owner_deletes(self, auth_api_client, batch):
        entry = log(batch)
        assert auth_api_client.delete(f"{URL}{entry.id}/").status_code == 204


class TestBatchWarningsField:
    def test_exposed_and_read_only(self, auth_api_client, batch):
        log(batch, "90.0")
        r = auth_api_client.patch(
            f"/api/v1/batches/{batch.id}/", {"warnings": []}, format="json"
        )
        assert r.status_code == 200
        assert len(r.data["warnings"]) == 1
        assert "above 80" in r.data["warnings"][0]
