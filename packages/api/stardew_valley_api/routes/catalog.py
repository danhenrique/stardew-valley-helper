"""Game data that the generic /game endpoints cannot serve in one call: bundles with their slots and
the universal gift tastes."""

from typing import cast

from stardew_valley_db.entities import BaseModel, Bundle, BundleRequirement, GiftTaste, Perfection, Recipe
from stardew_valley_db.entities.relations import UNIVERSAL_GIFTS_PK

from ..game_data import list_folder, localized_name, plain_attributes, to_plain
from ..init import app, logger, tracer
from ..machine_schedule import Quality
from ..models import (
    BundleOut,
    BundleRequirementOut,
    IngredientOut,
    LocalizedTextOut,
    RecipeKind,
    RecipeOut,
    RelationOut,
)
from ..schedule import Season
from ..ttl_cache import TtlCache

# Game data only changes on a dataset import; one query per bundle is too many for every request.
CACHE_TTL_SECONDS = 600
CACHE = TtlCache(CACHE_TTL_SECONDS)


def _requirement(model: BundleRequirement) -> BundleRequirementOut:
    # sk = REQUIRES#<index>#ITEM#<id> | REQUIRES#<index>#GOLD
    _, index, kind, *rest = model.sk.split("#")
    return BundleRequirementOut(
        index=int(index),
        item="#".join(rest) if kind == "ITEM" else None,
        qty=int(model.qty) if model.qty is not None else None,
        gold=int(model.gold) if model.gold is not None else None,
        rain_only=model.rain_only,
        seasons=cast(list[Season], list(model.seasons)) if model.seasons else None,
    )


def _requirement_index(requirement: BundleRequirementOut) -> int:
    return requirement.index


def _room_name(room: dict) -> LocalizedTextOut | None:
    name = room.get("name") or {}
    return LocalizedTextOut(en=name.get("en"), pt_br=name.get("ptBr")) if name else None


def _bundle(bundle: Bundle) -> BundleOut:
    room = to_plain(bundle.room) if bundle.room else {}
    requirements = sorted(
        (
            _requirement(model)
            for model in BaseModel.query(bundle.pk, BaseModel.sk.startswith("REQUIRES#"))
            if isinstance(model, BundleRequirement)
        ),
        key=_requirement_index,
    )
    return BundleOut(
        id=bundle.entity_id,
        name=localized_name(bundle),
        room_id=str(room.get("id") or ""),
        room_name=_room_name(room),
        remixed=bool(bundle.remixed),
        slots_required=int(bundle.slots_required or len(requirements)),
        min_quality=cast(Quality | None, bundle.quality),
        requirements=requirements,
    )


def _load_bundles() -> list[BundleOut]:
    bundles = []
    for model in list_folder("bundles"):
        if not isinstance(model, Bundle):
            continue
        try:
            bundles.append(_bundle(model))
        except (ValueError, KeyError, TypeError) as error:
            logger.warning("Skipping invalid bundle", extra={"bundleId": model.entity_id, "reason": str(error)})
    return bundles


@app.get("/bundles")
@tracer.capture_method
def list_bundles() -> list[BundleOut]:
    """Every Community Center bundle (standard and remixed) with its slots, ordered by room then id."""
    return CACHE.get("bundles", _load_bundles, keep=bool)


@app.get("/gifts/universal")
@tracer.capture_method
def list_universal_gifts() -> list[RelationOut]:
    """Universal gift tastes, as relations shaped like a villager's `GiftTaste` relations."""
    return [
        RelationOut(
            kind=type(model).__name__,
            pk=model.pk,
            sk=model.sk,
            attributes=plain_attributes(model, {"pk", "sk", "entity_type"}),
        )
        for model in BaseModel.query(UNIVERSAL_GIFTS_PK, BaseModel.sk.startswith("GIFT#"))
        if isinstance(model, GiftTaste)
    ]


def _recipe_ids(kind: RecipeKind) -> list[str]:
    """The recipes that count for perfection, in the dataset's order (the game's collection order)."""
    for model in list_folder("perfection"):
        if not isinstance(model, Perfection):
            continue
        for category in to_plain(model.categories) or []:
            if category.get("id") == kind:
                return [str(item) for item in category.get("items") or []]
    return []


def _ingredient(entry: dict) -> IngredientOut:
    return IngredientOut(
        item=entry.get("item"),
        category=entry.get("category"),
        any_of=entry.get("anyOf"),
        qty=int(entry.get("qty") or 1),
    )


def _load_recipes(kind: RecipeKind) -> list[RecipeOut]:
    ids = _recipe_ids(kind)
    found = {
        model.pk.removeprefix("ITEM#"): model
        for model in Recipe.batch_get([(f"ITEM#{item_id}", f"RECIPE#{kind}") for item_id in ids])
        if isinstance(model, Recipe)
    }
    return [
        RecipeOut(
            id=item_id,
            ingredients=[_ingredient(entry) for entry in to_plain(found[item_id].ingredients) or []],
            note=found[item_id].note,
        )
        for item_id in ids
        if item_id in found
    ]


@app.get("/recipes")
@tracer.capture_method
def list_recipes(kind: RecipeKind) -> list[RecipeOut]:
    """Cooking or crafting recipes that count for perfection, with their ingredients, in collection order."""
    return CACHE.get(f"recipes:{kind}", lambda: _load_recipes(kind), keep=bool)
