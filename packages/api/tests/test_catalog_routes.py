def test_should_return_bundle_with_room_and_ordered_slots_when_listing_bundles(client):
    [bundle] = client.get("/bundles").json()
    assert bundle["id"] == "test-bundle" and bundle["roomId"] == "pantry"
    assert bundle["roomName"] == {"en": "Pantry", "ptBr": "Copa"}
    assert bundle["remixed"] is False and bundle["slotsRequired"] == 2 and bundle["quality"] == "gold"
    assert bundle["requirements"] == [
        {"index": 0, "item": "test-fruit", "qty": 5, "gold": None, "rainOnly": None, "seasons": ["fall"]},
        {"index": 1, "item": None, "qty": None, "gold": 2500, "rainOnly": None, "seasons": None},
    ]


def test_should_return_universal_tastes_as_gift_relations_when_listing_universal_gifts(client):
    relations = client.get("/gifts/universal").json()
    sks = sorted(r["sk"] for r in relations)
    assert sks == ["GIFT#likes#CATEGORY#test-category", "GIFT#loves#ITEM#test-fruit"]
    likes = next(r for r in relations if r["sk"].startswith("GIFT#likes"))
    assert likes["kind"] == "GiftTaste" and likes["attributes"]["except"] == ["test-dish"]
