from django.urls import reverse


def test_requires_login(client, db):
    r = client.get(reverse("measuring"))
    assert r.status_code == 302
    assert "/accounts/login/" in r["Location"]


def test_content(auth_client):
    html = auth_client.get(reverse("measuring")).content.decode()
    for text in (
        "Reading a Hydrometer", "meniscus", "<svg", "Refractometer", "Thermometer",
        "pH meter", "Acid test kit", "Brix vs. gravity", 'id="brix-vs-gravity"',
    ):
        assert text in html


def test_old_hydrometer_url_redirects(auth_client):
    r = auth_client.get("/hydrometer/")
    assert r.status_code == 302
    assert r["Location"] == reverse("measuring")


def test_linked_from_sidebar(auth_client):
    html = auth_client.get(reverse("about")).content.decode()
    assert f'href="{reverse("measuring")}"' in html


def test_making_mead_page(auth_client):
    url = reverse("making_mead")
    html = auth_client.get(url).content.decode()
    assert "basic guide to making mead" in html
    assert f'href="{url}"' in html
