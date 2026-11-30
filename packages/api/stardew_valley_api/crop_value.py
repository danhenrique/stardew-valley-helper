"""Expected profit of a seed over a window or one continuous cycle (spec: seed profit accuracy). Pure
functions, no I/O.

The quality chances follow Stardew Profits (predictions.js), as ported in the MIT-licensed
stardew-valley-scheduler (cropProfit.ts). Growth reuses the game rules of ``schedule.py``.
"""

from collections.abc import Mapping
from dataclasses import dataclass, field, replace
from typing import Literal, cast

from .schedule import DAYS_PER_SEASON, SEASONS, CropSpec, Fertilizer, Season, effective_growth_days, speed_pct

ValueFertilizer = Literal["none", "basic", "quality", "deluxe", "speed-gro", "deluxe-speed-gro", "hyper-speed-gro"]

QUALITY_RATIO: dict[str, int] = {"basic": 1, "quality": 2, "deluxe": 3}
IRIDIUM_RATIO = 3

CropKind = Literal["fruit", "vegetable", "flower", "other"]
ValueMode = Literal["window", "continuous"]

# Tiller: raw fruits, vegetables and flowers sell for 10% more (needed for Artisan and Agriculturist).
TILLER_KINDS: frozenset[str] = frozenset({"fruit", "vegetable", "flower"})

# Tea bushes give one leaf a day, only on days 22–28 of a season (the dataset flags them with this note).
BLOOM_NOTE = "harvestOnlyLast7DaysOfSeason"
BLOOM_FIRST_DAY = 22
BLOOM_DAYS = DAYS_PER_SEASON - BLOOM_FIRST_DAY + 1

# Keg outputs that are not wine or juice, with the price used when the dataset has none.
KEG_SPECIAL: dict[str, tuple[str, int]] = {
    "hops": ("pale-ale", 300),
    "wheat": ("beer", 200),
    "tea-leaves": ("green-tea", 100),
    # 5 beans make one Coffee (150g): the value is per bean, like every other per-unit price here.
    "coffee-bean": ("coffee", 30),
}
# Crops one machine batch takes; every product not listed takes one.
BATCH_INPUTS: dict[str, int] = {"coffee": 5}


@dataclass(frozen=True)
class QualityChances:
    normal: float
    silver: float
    gold: float
    iridium: float


NORMAL_ONLY = QualityChances(1, 0, 0, 0)


@dataclass(frozen=True)
class QualityPrices:
    normal: int
    silver: int
    gold: int
    iridium: int


@dataclass(frozen=True)
class ArtisanProduct:
    item: str
    price: int


@dataclass(frozen=True)
class Crop:
    """What the value needs to know about one seed and its produce."""

    spec: CropSpec
    produce_id: str | None = None
    sell_price: int | None = None
    kind: CropKind = "other"
    extra_yield: float = 0
    seed_price: int | None = None
    """Cheapest shop price of one seed; ``None`` when no shop sells it for gold."""
    bloom_only: bool = False
    """Tea: leaves only on days 22–28, always normal quality, no fertilizer or profession effect."""
    artisan_prices: Mapping[str, int] = field(default_factory=dict)


@dataclass(frozen=True)
class Grower:
    fertilizer: ValueFertilizer = "none"
    farming_level: int = 0
    agriculturist: bool = False
    artisan: bool = False

    @property
    def tiller(self) -> bool:
        """Both level-10 professions the profile knows come from Tiller."""
        return self.agriculturist or self.artisan


@dataclass(frozen=True)
class Machines:
    """Processing days of each product item, from the stored preserves jar and keg."""

    jar: Mapping[str, int] = field(default_factory=dict)
    keg: Mapping[str, int] = field(default_factory=dict)


NO_MACHINES = Machines()


@dataclass(frozen=True)
class Destination:
    """The harvest sent to a preserves jar or a keg."""

    product: ArtisanProduct
    profit_per_day_tenths: int
    processing_days: int | None = None
    machines_per_tile_tenths: int | None = None
    """Machines one tile keeps busy while producing."""
    gain_per_machine_day_tenths: int | None = None
    """Gold one machine adds per day over selling the crop raw."""


@dataclass(frozen=True)
class SeedValue:
    harvests: int
    days: int
    will_not_mature: bool
    approximate: bool
    plantings: int = 0
    seed_price: int | None = None
    seed_cost: int = 0
    profit_total: int | None = None
    profit_per_day_tenths: int | None = None
    prices: QualityPrices | None = None
    jar: Destination | None = None
    keg: Destination | None = None
    cycle_days: int | None = None


def quality_chances(farming_level: int, ratio: int) -> QualityChances:
    gold = 0.2 * (farming_level / 10) + 0.2 * ratio * ((farming_level + 2) / 12) + 0.01
    silver = min(0.75, gold * 2)
    if ratio >= IRIDIUM_RATIO:
        iridium = gold / 2
        return QualityChances(0, (1 - gold) * (1 - iridium), gold * (1 - iridium), iridium)
    return QualityChances((1 - gold) * (1 - silver), (1 - gold) * silver, gold, 0)


def quality_prices(sell_price: int, tiller: bool = False) -> QualityPrices:
    """Sell price per quality; the game multiplies quality and Tiller first, then floors once.

    Integer math (percent): floats would floor 1.25 × p or 1.5 × p one gold low for some prices.
    """
    bonus = 110 if tiller else 100
    return QualityPrices(*(sell_price * quality * bonus // 10000 for quality in (100, 125, 150, 200)))


def gold_per_harvest(prices: QualityPrices, extra_yield: float, chances: QualityChances) -> float:
    """Expected gold of one harvest; extra crops are always normal quality."""
    return (
        chances.normal * prices.normal
        + chances.silver * prices.silver
        + chances.gold * prices.gold
        + chances.iridium * prices.iridium
        + extra_yield * prices.normal
    )


def _artisan(item: str, price: int, artisan: bool) -> ArtisanProduct:
    # Artisan: +40%, floored; integer math avoids 180 × 1.4 = 251.999…
    return ArtisanProduct(item, price * 14 // 10 if artisan else price)


def jar_product(
    produce_id: str, kind: CropKind, sell_price: int, artisan: bool, dataset_price: int | None = None
) -> ArtisanProduct | None:
    """Jelly from fruit, pickles from vegetables; the dataset price wins over the 2p + 50 formula."""
    if kind not in ("fruit", "vegetable"):
        return None
    item = "jelly" if kind == "fruit" else "pickles"
    return _artisan(item, dataset_price if dataset_price is not None else 2 * sell_price + 50, artisan)


def keg_product(
    produce_id: str, kind: CropKind, sell_price: int, artisan: bool, dataset_price: int | None = None
) -> ArtisanProduct | None:
    """Wine from fruit, juice from vegetables or a special brew; the dataset price wins over formulas."""
    if produce_id in KEG_SPECIAL:
        item, fallback = KEG_SPECIAL[produce_id]
    elif kind == "fruit":
        item, fallback = "wine", 3 * sell_price
    elif kind == "vegetable":
        item, fallback = "juice", sell_price * 9 // 4
    else:
        return None
    return _artisan(item, dataset_price if dataset_price is not None else fallback, artisan)


def season_span(seasons: list[Season], start: Season) -> int:
    """Consecutive growing seasons from ``start``; winter does not wrap to spring."""
    count = 0
    for season in SEASONS[SEASONS.index(start) :]:
        if season not in seasons:
            break
        count += 1
    return count


def harvest_days(
    crop: CropSpec, from_day: int, speed: Fertilizer, agriculturist: bool, span_days: int = DAYS_PER_SEASON
) -> tuple[list[int], bool]:
    """Harvest days (1–span) planting on ``from_day``; single-harvest crops are replanted on harvest day."""
    growth, approximate = effective_growth_days(crop, speed_pct(speed, agriculturist))
    return _harvest_days(from_day, growth, crop.regrow_days, span_days), approximate


def _harvest_days(from_day: int, growth: int, regrow_days: int | None, span_days: int) -> list[int]:
    days = []
    day = from_day + growth
    while day <= span_days:
        days.append(day)
        day += regrow_days or growth
    return days


def _in_bloom(day: int) -> bool:
    return (day - 1) % DAYS_PER_SEASON + 1 >= BLOOM_FIRST_DAY


def _split_fertilizer(fertilizer: ValueFertilizer) -> tuple[int, Fertilizer]:
    """Quality ratio and speed of a fertilizer; one tile holds one fertilizer."""
    ratio = QUALITY_RATIO.get(fertilizer, 0)
    return ratio, cast(Fertilizer, "none" if fertilizer in QUALITY_RATIO else fertilizer)


def _growth(crop: Crop, grower: Grower) -> tuple[int, bool]:
    """Days to the first harvest; tea bushes ignore fertilizer and Agriculturist."""
    if crop.bloom_only:
        return crop.spec.growth_days, False
    _, speed = _split_fertilizer(grower.fertilizer)
    return effective_growth_days(crop.spec, speed_pct(speed, grower.agriculturist))


def _destination(
    product: ArtisanProduct | None,
    machine_days: Mapping[str, int],
    units: float,
    seed_cost: int,
    days: int,
    rate: float,
    raw_unit: float,
) -> Destination | None:
    if product is None:
        return None
    profit_per_day = round(10 * (units * product.price - seed_cost) / days)
    processing = machine_days.get(product.item)
    if processing is None:
        return Destination(product, profit_per_day)
    inputs = BATCH_INPUTS.get(product.item, 1)
    return Destination(
        product,
        profit_per_day,
        processing,
        round(10 * rate * processing / inputs),
        round(10 * inputs * (product.price - raw_unit) / processing),
    )


def _value(
    crop: Crop,
    grower: Grower,
    machines: Machines,
    *,
    harvests: int,
    days: int,
    plantings: int,
    cycle: int,
    approximate: bool,
    cycle_days: int | None = None,
) -> SeedValue:
    """Profit of ``harvests`` harvests spread over ``days`` days, ``plantings`` seeds bought."""
    seed_cost = plantings * (crop.seed_price or 0)
    base = SeedValue(
        harvests,
        days,
        not harvests,
        approximate,
        plantings,
        crop.seed_price,
        seed_cost,
        cycle_days=cycle_days,
    )
    if crop.sell_price is None:
        return base
    tiller = grower.tiller and crop.kind in TILLER_KINDS
    prices = quality_prices(crop.sell_price, tiller)
    ratio, _ = _split_fertilizer(grower.fertilizer)
    chances = NORMAL_ONLY if crop.bloom_only else quality_chances(grower.farming_level, ratio)
    per_harvest = gold_per_harvest(prices, crop.extra_yield, chances)
    profit = harvests * per_harvest - seed_cost
    base = replace(base, profit_total=round(profit), profit_per_day_tenths=round(10 * profit / days))
    if crop.produce_id is None:
        return base
    yield_per_harvest = 1 + crop.extra_yield
    destination = {
        "units": harvests * yield_per_harvest,
        "seed_cost": seed_cost,
        "days": days,
        "rate": yield_per_harvest / cycle,
        "raw_unit": per_harvest / yield_per_harvest,
    }
    jar = jar_product(crop.produce_id, crop.kind, crop.sell_price, grower.artisan, crop.artisan_prices.get("jarPrice"))
    keg = keg_product(crop.produce_id, crop.kind, crop.sell_price, grower.artisan, crop.artisan_prices.get("kegPrice"))
    return replace(
        base,
        prices=prices,
        jar=_destination(jar, machines.jar, **destination),
        keg=_destination(keg, machines.keg, **destination),
    )


def seed_value(
    crop: Crop,
    grower: Grower,
    *,
    from_day: int = 1,
    span_days: int = DAYS_PER_SEASON,
    machines: Machines = NO_MACHINES,
) -> SeedValue:
    """Profit planting on ``from_day`` of a window of ``span_days`` days (consecutive seasons)."""
    growth, approximate = _growth(crop, grower)
    days = _harvest_days(from_day, growth, crop.spec.regrow_days, span_days)
    if crop.bloom_only:
        days = [day for day in days if _in_bloom(day)]
    harvests = len(days)
    # A regrowing crop is bought once; a single-harvest one again on every harvest day.
    plantings = min(harvests, 1) if crop.spec.regrow_days else harvests
    return _value(
        crop,
        grower,
        machines,
        harvests=harvests,
        days=span_days - from_day + 1,
        plantings=plantings,
        cycle=1 if crop.bloom_only else crop.spec.regrow_days or growth,
        approximate=approximate,
    )


def continuous_value(crop: Crop, grower: Grower, machines: Machines = NO_MACHINES) -> SeedValue:
    """Steady state of a bed that never dies (greenhouse, Ginger Island).

    Regrowing crops cycle every ``regrowDays`` (speed fertilizers do not touch regrowth, the first growth
    fades out over time); single-harvest crops are replanted, so they cycle every effective growth and
    cost one seed per cycle. Tea gives 7 leaves every 28 days (the bloom week of every season).
    """
    if crop.bloom_only:
        return _value(
            crop,
            grower,
            machines,
            harvests=BLOOM_DAYS,
            days=DAYS_PER_SEASON,
            plantings=0,
            cycle=1,
            approximate=False,
            cycle_days=DAYS_PER_SEASON,
        )
    growth, approximate = _growth(crop, grower)
    cycle = crop.spec.regrow_days or growth
    return _value(
        crop,
        grower,
        machines,
        harvests=1,
        days=cycle,
        plantings=0 if crop.spec.regrow_days else 1,
        cycle=cycle,
        approximate=approximate and not crop.spec.regrow_days,
        cycle_days=cycle,
    )
