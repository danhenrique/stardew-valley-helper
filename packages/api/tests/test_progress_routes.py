import pytest


def test_should_return_every_tracker_empty_when_player_is_new(client_as):
    body = client_as("p1").get("/me/progress").json()
    assert body == {t: [] for t in ("bundles", "museum", "cooking", "crafting", "monsters", "achievements")}


def test_should_return_sorted_ids_when_marking_progress(client_as):
    client = client_as("p1")
    for item_id in ("test-bundle.1", "test-bundle.0"):
        assert client.put(f"/me/progress/bundles/{item_id}").status_code == 204
    assert client.put("/me/progress/museum/amethyst").status_code == 204
    body = client.get("/me/progress").json()
    assert body["bundles"] == ["test-bundle.0", "test-bundle.1"] and body["museum"] == ["amethyst"]


def test_should_be_idempotent_when_marking_and_unmarking_twice(client_as):
    client = client_as("p1")
    client.put("/me/progress/museum/amethyst")
    client.put("/me/progress/museum/amethyst")
    assert client.get("/me/progress").json()["museum"] == ["amethyst"]
    assert client.delete("/me/progress/museum/amethyst").status_code == 204
    assert client.delete("/me/progress/museum/amethyst").status_code == 204
    assert client.get("/me/progress").json()["museum"] == []


def test_should_not_show_progress_of_other_players_when_reading_progress(client_as):
    client_as("p1").put("/me/progress/cooking/test-dish")
    assert client_as("p2").get("/me/progress").json()["cooking"] == []


@pytest.mark.parametrize("item_id", ["Amethyst", "a_b", "bundle.123", "x" * 65, "a.b"])
def test_should_return_422_when_item_id_is_invalid(client_as, item_id):
    assert client_as("p1").put(f"/me/progress/museum/{item_id}").status_code == 422


def test_should_return_422_when_tracker_is_unknown(client_as):
    assert client_as("p1").put("/me/progress/friends/abigail").status_code == 422


def test_should_return_409_when_tracker_is_full(client_as, monkeypatch):
    from stardew_valley_db.entities import player

    monkeypatch.setattr(player, "PROGRESS_LIMIT", 1)
    client = client_as("p1")
    assert client.put("/me/progress/museum/a").status_code == 204
    assert client.put("/me/progress/museum/b").status_code == 409


def test_should_return_403_when_caller_is_unknown(client):
    assert client.get("/me/progress").status_code == 403
