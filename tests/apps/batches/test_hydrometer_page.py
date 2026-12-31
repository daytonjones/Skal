from django.urls import reverse


def test_requires_login(client, db):
    r = client.get(reverse("hydrometer"))
    assert r.status_code == 302
    assert "/accounts/login/" in r["Location"]


def test_content(auth_client):
    r = auth_client.get(reverse("hydrometer"))
    assert r.status_code == 200
    html = r.content.decode()
    for text in (
        "Reading a Hydrometer", "Sanitize", "meniscus", "<svg", "60°F", "68°F",
        "1.000", "distilled water",
    ):
        assert text in html


def test_linked_from_sidebar(auth_client):
    html = auth_client.get(reverse("about")).content.decode()
    assert f'href="{reverse("hydrometer")}"' in html
