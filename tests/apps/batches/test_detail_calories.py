import datetime

import pytest
from django.urls import reverse

from apps.batches.models import Batch


@pytest.mark.django_db
def test_detail_calories_are_for_the_5oz_glass_in_the_label(auth_client, user):
    batch = Batch.objects.create(
        user=user,
        name="Calorie Mead",
        batch_size="1.0",
        og="1.100",
        fg="1.000",
        primary_date=datetime.date(2025, 1, 1),
    )
    response = auth_client.get(reverse("batches:detail", args=[batch.pk]))

    abv = response.context["abv"]
    expected = (abv / 100) * 0.789 * 7 * (5 * 29.5735)
    assert response.context["calories"] == pytest.approx(expected)
    assert "Cal/5oz" in response.content.decode()
