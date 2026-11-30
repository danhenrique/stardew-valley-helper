"""Game data that the generic /game endpoints cannot serve in one call: bundles with their slots and
the universal gift tastes."""

from stardew_valley_db.entities import BaseModel, Bundle, BundleRequirement, GiftTaste
from stardew_valley_db.entities.relations import UNIVERSAL_GIFTS_PK

from ..game_data import list_folder, localized_name, plain_attributes, to_plain
from ..init import app, logger, tracer
from ..models import BundleOut, BundleRequirementOut, LocalizedTextOut, RelationOut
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
        seasons=list(model.seasons) if model.seasons else None,  # type: ignore[arg-type]
    )


def _room_name(room: dict) -> LocalizedTextOut | None:
    name = room.get("name") or {}
    return LocalizedTextOut(en=name.get("en"), pt_br=name.get("ptBr")) if name else None


def _bundle(bundle: Bundle) -> BundleOut:
    room = to_plain(bundle.room) if bundle.room else {}
    requirements = [
        _requirement(model)
        for model in BaseModel.query(bundle.pk, BaseModel.sk.startswith("REQUIRES#"))
        if isinstance(model, BundleRequirement)
    ]
    return BundleOut(
        id=bundle.entity_id,
        name=localized_name(bundle),
        room_id=str(room.get("id") or ""),
        room_name=_room_name(room),
        remixed=bool(bundle.remixed),
        slots_required=int(bundle.slots_required or len(requirements)),
        quality=bundle.quality,
        requirements=sorted(requirements, key=lambda r: r.index),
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
