"""Read-only game catalog endpoints."""

from dataclasses import asdict
from typing import Annotated, Any, cast

from fastapi import HTTPException, Query
from stardew_valley_db.entities import BaseModel, GameEntity, Item
from stardew_valley_db.entities.keys import ITEM_FOLDERS

from ..crop_value import (
    BLOOM_NOTE,
    Crop,
    CropKind,
    Destination,
    Grower,
    Machines,
    ValueFertilizer,
    ValueMode,
    continuous_value,
    season_span,
    seed_value,
)
from ..game_data import (
    COMMON_ATTRIBUTES,
    KEY_ATTRIBUTES,
    entity_key,
    folder_of,
    is_known_folder,
    list_folder,
    localized_name,
    plain_attributes,
    to_plain,
)
from ..init import app, tracer
from ..models import (
    NOT_FOUND_RESPONSE,
    ArtisanProductOut,
    GameEntityDetailOut,
    GameEntityOut,
    LocalizedTextOut,
    PlantableOut,
    QualityPricesOut,
    RelationOut,
    SeedValueOut,
)
from ..schedule import DAYS_PER_SEASON, SEASONS, Location, Season
from ..schedule_service import crop_spec


def _entity_fields(model: GameEntity) -> dict[str, Any]:
    return {
        "type": folder_of(model),
        "id": model.entity_id,
        "name": localized_name(model),
        "name_verified": model.name_verified,
        "attributes": plain_attributes(model, KEY_ATTRIBUTES | COMMON_ATTRIBUTES),
    }


def _relation_out(model: BaseModel) -> RelationOut:
    return RelationOut(
        kind=type(model).__name__,
        pk=model.pk,
        sk=model.sk,
        attributes=plain_attributes(model, {"pk", "sk", "entity_type"}),
    )


def _require_folder(folder: str) -> None:
    if not is_known_folder(folder):
        raise HTTPException(status_code=404, detail="Unknown game data type")


# Items come last so they win when a building or category shares their id.
_NAMED_FOLDERS = ("buildings", "categories", *sorted(ITEM_FOLDERS))


# Declared before /game/{type} so "names" is not read as a folder.
@app.get("/game/names")
@tracer.capture_method
def list_game_names() -> dict[str, LocalizedTextOut]:
    names: dict[str, LocalizedTextOut] = {}
    for folder in _NAMED_FOLDERS:
        for model in list_folder(folder):
            name = localized_name(model)
            if name:
                names[model.entity_id] = name
    return names


@app.get("/game/{type}", responses=NOT_FOUND_RESPONSE)
@tracer.capture_method
def list_game_entities(type: str) -> list[GameEntityOut]:
    _require_folder(type)
    return [GameEntityOut(**_entity_fields(model)) for model in list_folder(type)]


@app.get("/game/{type}/{id}", responses=NOT_FOUND_RESPONSE)
@tracer.capture_method
def get_game_entity(type: str, id: str) -> GameEntityDetailOut:
    _require_folder(type)
    pk, sk = entity_key(type, id)
    items = list(BaseModel.query(pk))
    main = next((m for m in items if m.sk == sk and isinstance(m, GameEntity)), None)
    if main is None or folder_of(main) != type:
        raise HTTPException(status_code=404, detail="Game entity not found")
    relations = [_relation_out(m) for m in items if m is not main]
    return GameEntityDetailOut(**_entity_fields(main), relations=relations)


@app.get("/game/items/{id}/references")
@tracer.capture_method
def get_item_references(id: str, prefix: Annotated[str | None, Query(max_length=64)] = None) -> list[RelationOut]:
    condition = BaseModel.gsi2sk.startswith(prefix) if prefix else None
    return [_relation_out(m) for m in BaseModel.gsi2_index.query(f"ITEM#{id}", range_key_condition=condition)]


def _plantable(model: Item) -> PlantableOut | None:
    if model.crop:
        regrow = model.crop.regrow_days
        last_planting_day = model.crop.last_planting_day
        return PlantableOut(
            id=model.entity_id,
            name=localized_name(model),
            kind="crop",
            seasons=cast(list[Season], list(model.crop.seasons)),
            growth_days=int(model.crop.growth_days),
            regrow_days=int(regrow) if regrow is not None else None,
            last_planting_day=int(last_planting_day) if last_planting_day is not None else None,
        )
    if model.fruit_tree:
        return PlantableOut(
            id=model.entity_id,
            name=localized_name(model),
            kind="fruit_tree",
            seasons=[cast(Season, model.fruit_tree.season)],
            days_to_mature=int(model.fruit_tree.days_to_mature),
        )
    return None


@app.get("/plantables")
@tracer.capture_method
def list_plantables(season: Season | None = None, location: Location = "farm") -> list[PlantableOut]:
    plantables = []
    for folder in ("seeds", "fruit-trees"):
        for model in list_folder(folder):
            plantable = _plantable(model) if isinstance(model, Item) else None
            if plantable is None:
                continue
            if location == "farm" and season and plantable.kind == "crop" and season not in plantable.seasons:
                continue
            plantables.append(plantable)
    return plantables


CROP_KINDS: dict[str, CropKind] = {"fruits": "fruit", "vegetables": "vegetable", "flowers": "flower"}
MACHINE_ITEMS = {"jar": "preserves-jar", "keg": "keg"}


def _artisan_prices(item: Item) -> dict[str, int]:
    """Dataset keg/jar prices of a produce item (``{"kegPrice": .., "jarPrice": ..}``), when present."""
    stored = item.artisan.as_dict() if item.artisan is not None else {}
    return {key: int(stored[key]) for key in ("kegPrice", "jarPrice") if stored.get(key) is not None}


def _processing_days(machine: Item | None) -> dict[str, int]:
    """Days of each output of a stored machine (``{"wine": 7, ...}``)."""
    steps = [to_plain(step) for step in machine.processing or []] if machine else []
    return {str(step["output"]): int(step["days"]) for step in steps if "output" in step and "days" in step}


def _value_data(produce_ids: set[str]) -> tuple[dict[str, Item], Machines]:
    """Produce items that have a price, and the jar and keg processing days, in one batch read."""
    machine_ids = set(MACHINE_ITEMS.values())
    keys = [(f"ITEM#{entity_id}", "ITEM") for entity_id in sorted(produce_ids | machine_ids)]
    items = {item.entity_id: item for item in Item.batch_get(keys) if isinstance(item, Item)}
    machines = Machines(
        jar=_processing_days(items.get(MACHINE_ITEMS["jar"])),
        keg=_processing_days(items.get(MACHINE_ITEMS["keg"])),
    )
    produce = {key: item for key, item in items.items() if key in produce_ids and item.sell_price is not None}
    return produce, machines


def _value_crop(seed: Item, produce: dict[str, Item]) -> Crop:
    assert seed.crop is not None
    produce_id = str(seed.crop.produce) if seed.crop.produce else None
    item = produce.get(produce_id) if produce_id else None
    seed_price = seed.crop.seed_price
    return Crop(
        crop_spec(seed),
        produce_id=produce_id,
        sell_price=int(item.sell_price) if item is not None and item.sell_price is not None else None,
        kind=CROP_KINDS.get(str(item.item_type), "other") if item is not None else "other",
        extra_yield=float(seed.crop.average_extra_yield or 0),
        seed_price=int(seed_price) if seed_price is not None else None,
        bloom_only=BLOOM_NOTE in (seed.crop.notes or []),
        artisan_prices=_artisan_prices(item) if item is not None else {},
    )


def _span_days(crop: Crop, season: Season | None, location: Location) -> int:
    """Farm: the consecutive seasons the crop lives in from ``season`` (or its first season)."""
    if location != "farm":
        return DAYS_PER_SEASON
    start = season or min(crop.spec.seasons, key=SEASONS.index)
    return DAYS_PER_SEASON * max(1, season_span(crop.spec.seasons, start))


def _product_out(destination: Destination | None) -> ArtisanProductOut | None:
    if destination is None:
        return None
    return ArtisanProductOut(
        item=destination.product.item,
        price=destination.product.price,
        profit_per_day_tenths=destination.profit_per_day_tenths,
        processing_days=destination.processing_days,
        machines_per_tile_tenths=destination.machines_per_tile_tenths,
        gain_per_machine_day_tenths=destination.gain_per_machine_day_tenths,
    )


@app.get("/plantables/value")
@tracer.capture_method
def list_seed_values(
    season: Season | None = None,
    from_day: Annotated[int, Query(alias="fromDay", ge=1, le=28)] = 1,
    fertilizer: ValueFertilizer = "none",
    farming_level: Annotated[int, Query(alias="farmingLevel", ge=0, le=10)] = 0,
    agriculturist: bool = False,
    artisan: bool = False,
    location: Location = "farm",
    mode: ValueMode = "window",
) -> list[SeedValueOut]:
    """Farm with a season: that season's crops from ``fromDay``, through every following season they live
    in. Farm without a season: every crop from day 1 of its first season. Greenhouse and Ginger Island:
    every crop, over 28 days or one continuous cycle. Profit is sales minus seeds."""
    if location == "farm" and mode == "continuous":
        raise HTTPException(status_code=422, detail="The continuous mode is only for greenhouse or Ginger Island")
    by_season = location == "farm" and season is not None
    if not by_season:
        from_day = 1
    seeds = [
        model
        for model in list_folder("seeds")
        if isinstance(model, Item) and model.crop and (not by_season or season in model.crop.seasons)
    ]
    produce, machines = _value_data({str(seed.crop.produce) for seed in seeds if seed.crop and seed.crop.produce})
    grower = Grower(fertilizer, farming_level, agriculturist, artisan)
    values = []
    for seed in seeds:
        crop = _value_crop(seed, produce)
        if mode == "continuous":
            value = continuous_value(crop, grower, machines)
        else:
            span = _span_days(crop, season if by_season else None, location)
            value = seed_value(crop, grower, from_day=from_day, span_days=span, machines=machines)
        values.append(
            SeedValueOut(
                id=seed.entity_id,
                harvests=value.harvests,
                days=value.days,
                will_not_mature=value.will_not_mature,
                approximate=value.approximate,
                plantings=value.plantings,
                seed_price=value.seed_price,
                seed_cost=value.seed_cost,
                profit_total=value.profit_total,
                profit_per_day_tenths=value.profit_per_day_tenths,
                prices=QualityPricesOut(**asdict(value.prices)) if value.prices else None,
                jar=_product_out(value.jar),
                keg=_product_out(value.keg),
                cycle_days=value.cycle_days,
            )
        )
    return values
