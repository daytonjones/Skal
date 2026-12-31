from datetime import date
from decimal import Decimal

import pytest
from django.core.exceptions import ValidationError
from django.urls import reverse

from apps.batches.models import Batch, TemperatureLog


def make_batch(owner, **kwargs):
    data = {"name": "Temp Mead", "og": "1.100", "primary_date": date(2026, 1, 1)}
    data.update(kwargs)
    return Batch.objects.create(user=owner, **data)


@pytest.fixture
def batch(db, user):
    return make_batch(user)


@pytest.fixture
def public_batch(db, other_user):
    return make_batch(other_user, name="Theirs", is_public=True)


def log(batch, temp, day=date(2026, 1, 2), note=""):
    return TemperatureLog.objects.create(
        batch=batch, date=day, temperature=Decimal(temp), note=note
    )


class TestModel:
    def test_ordering_newest_first(self, batch):
        a = log(batch, "70", date(2026, 1, 3))
        b = log(batch, "71", date(2026, 1, 2))
        c = log(batch, "72", date(2026, 1, 3))
        assert list(batch.temperature_logs.all()) == [c, a, b]

    @pytest.mark.parametrize("temp", ["31.9", "120.1"])
    def test_out_of_range_rejected(self, batch, temp):
        entry = TemperatureLog(batch=batch, date=date(2026, 1, 2), temperature=Decimal(temp))
        with pytest.raises(ValidationError):
            entry.full_clean()

    @pytest.mark.parametrize("temp", ["32", "120"])
    def test_bounds_accepted(self, batch, temp):
        TemperatureLog(
            batch=batch, date=date(2026, 1, 2), temperature=Decimal(temp)
        ).full_clean()


class TestWarnings:
    def test_none_by_default(self, batch):
        assert batch.warnings == []

    @pytest.mark.parametrize("temp,word", [("80.1", "above 80"), ("57.9", "below 58")])
    def test_out_of_band_reading(self, batch, temp, word):
        log(batch, temp, date(2026, 2, 3))
        [warning] = batch.warnings
        assert word in warning
        assert temp in warning
        assert "2026-02-03" in warning

    @pytest.mark.parametrize("temp", ["58", "80"])
    def test_band_edges_are_fine(self, batch, temp):
        log(batch, temp)
        assert batch.warnings == []

    def test_only_latest_reading_counts(self, batch):
        log(batch, "90", date(2026, 1, 2))
        log(batch, "70", date(2026, 1, 3))
        assert batch.warnings == []

    def test_no_temperature_warning_once_bottled(self, batch):
        log(batch, "90")
        batch.bottled_done = True
        batch.save()
        assert batch.warnings == []

    @pytest.mark.parametrize("fg", ["1.100", "1.110"])
    def test_fg_not_below_og(self, user, db, fg):
        [warning] = make_batch(user, fg=fg).warnings
        assert "not lower than original gravity" in warning

    def test_fg_below_og_is_fine(self, user, db):
        assert make_batch(user, fg="1.000").warnings == []


class TestDetailPage:
    def url(self, batch):
        return reverse("batches:detail", args=[batch.pk])

    def test_shows_warnings_readings_and_form(self, auth_client, batch):
        entry = log(batch, "85.5", note="heat wave")
        html = auth_client.get(self.url(batch)).content.decode()
        assert "batch-warnings" in html
        assert "above 80" in html
        assert "Temperature Log" in html
        assert "heat wave" in html
        assert reverse("batches:add_temperature", args=[batch.pk]) in html
        assert reverse("batches:delete_temperature", args=[entry.pk]) in html
        assert f'value="{date.today().isoformat()}"' in html

    def test_no_warning_box_when_healthy(self, auth_client, batch):
        assert "batch-warnings" not in auth_client.get(self.url(batch)).content.decode()

    def test_non_owner_sees_readings_without_controls(self, auth_client, public_batch):
        entry = log(public_batch, "70", note="cellar")
        html = auth_client.get(self.url(public_batch)).content.decode()
        assert "cellar" in html
        assert reverse("batches:add_temperature", args=[public_batch.pk]) not in html
        assert reverse("batches:delete_temperature", args=[entry.pk]) not in html


class TestAdd:
    def post(self, client, batch, **data):
        payload = {"date": "2026-03-01", "temperature": "68.5", "note": "ok"}
        payload.update(data)
        return client.post(reverse("batches:add_temperature", args=[batch.pk]), payload)

    def test_owner_adds(self, auth_client, batch):
        r = self.post(auth_client, batch)
        assert r.status_code == 302
        assert r["Location"] == reverse("batches:detail", args=[batch.pk])
        entry = batch.temperature_logs.get()
        assert (entry.temperature, entry.note) == (Decimal("68.5"), "ok")

    @pytest.mark.parametrize("data", [
        {"temperature": "200"}, {"temperature": "warm"}, {"date": ""},
        {"note": "x" * 201},
    ])
    def test_invalid_input_saves_nothing(self, auth_client, batch, data):
        r = self.post(auth_client, batch, **data)
        assert r.status_code == 302
        assert not TemperatureLog.objects.exists()

    def test_non_owner_gets_404(self, auth_client, public_batch):
        assert self.post(auth_client, public_batch).status_code == 404
        assert not TemperatureLog.objects.exists()

    def test_get_not_allowed(self, auth_client, batch):
        r = auth_client.get(reverse("batches:add_temperature", args=[batch.pk]))
        assert r.status_code == 405

    def test_requires_login(self, client, batch):
        r = self.post(client, batch)
        assert "/accounts/login/" in r["Location"]
        assert not TemperatureLog.objects.exists()


class TestDelete:
    def url(self, entry):
        return reverse("batches:delete_temperature", args=[entry.pk])

    def test_owner_deletes(self, auth_client, batch):
        entry = log(batch, "70")
        r = auth_client.post(self.url(entry))
        assert r["Location"] == reverse("batches:detail", args=[batch.pk])
        assert not TemperatureLog.objects.exists()

    def test_non_owner_gets_404(self, auth_client, public_batch):
        entry = log(public_batch, "70")
        assert auth_client.post(self.url(entry)).status_code == 404
        assert TemperatureLog.objects.exists()

    def test_get_not_allowed(self, auth_client, batch):
        entry = log(batch, "70")
        assert auth_client.get(self.url(entry)).status_code == 405
        assert TemperatureLog.objects.exists()
