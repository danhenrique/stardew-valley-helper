from dataclasses import replace

from pytest import approx

from stardew_valley_api.crop_value import (
    ArtisanProduct,
    Crop,
    Grower,
    Machines,
    QualityChances,
    QualityPrices,
    continuous_value,
    gold_per_harvest,
    harvest_days,
    jar_product,
    keg_product,
    quality_chances,
    quality_prices,
    season_span,
    seed_value,
)
from stardew_valley_api.schedule import CropSpec

PARSNIP = CropSpec(["spring"], 4, [1, 1, 1, 1], None)
CAULIFLOWER = CropSpec(["spring"], 12, [1, 2, 4, 4, 1], None)
GREEN_BEAN = CropSpec(["spring"], 10, [1, 1, 1, 3, 4], 3)
NO_PHASES = CropSpec(["spring"], 4, None, None)
ANCIENT = CropSpec(["spring", "summer", "fall"], 28, None, 7)
TEA = CropSpec(["spring", "summer", "fall"], 20, None, 1)
STARFRUIT = CropSpec(["summer"], 13, [2, 3, 2, 3, 3], None)
COFFEE = CropSpec(["spring", "summer"], 10, [1, 2, 2, 3, 2], 2)
HOPS = CropSpec(["summer"], 11, [1, 1, 2, 3, 4], 1)

NOVICE = Grower()
MACHINES = Machines(jar={"jelly": 3, "pickles": 3}, keg={"wine": 7, "juice": 4, "pale-ale": 2, "coffee": 1})

# Level 0, no fertilizer: 0.9702 normal, 0.0198 silver, 0.01 gold.
STARFRUIT_HARVEST = 750 * 0.9702 + 937 * 0.0198 + 1125 * 0.01


def chances_tuple(c: QualityChances) -> tuple[float, float, float, float]:
    return (c.normal, c.silver, c.gold, c.iridium)


def starfruit(**changes) -> Crop:
    base = Crop(STARFRUIT, produce_id="starfruit", sell_price=750, kind="fruit", seed_price=400)
    return replace(base, **changes)


# --- quality -----------------------------------------------------------------------------------------


def test_should_give_mostly_normal_quality_when_level_0_without_fertilizer():
    assert chances_tuple(quality_chances(0, 0)) == approx((0.9702, 0.0198, 0.01, 0))


def test_should_raise_gold_chance_when_level_10_with_quality_fertilizer():
    assert chances_tuple(quality_chances(10, 2)) == approx((0.0975, 0.2925, 0.61, 0))


def test_should_allow_iridium_when_level_10_with_deluxe_fertilizer():
    assert chances_tuple(quality_chances(10, 3)) == approx((0, 0.11305, 0.48195, 0.405))


def test_should_floor_quality_prices_and_add_extra_at_normal_price_when_pricing_a_harvest():
    # 80·0.9702 + 100·0.0198 + 120·0.01 + 0.2·80
    assert gold_per_harvest(quality_prices(80), 0.2, quality_chances(0, 0)) == approx(96.796)
    # p = 35: silver ⌊43.75⌋ = 43, gold ⌊52.5⌋ = 52, iridium 70
    assert gold_per_harvest(quality_prices(35), 0, QualityChances(0, 0.5, 0.25, 0.25)) == approx(52.0)


def test_should_floor_silver_and_gold_and_double_iridium_when_pricing_qualities():
    assert quality_prices(750) == QualityPrices(750, 937, 1125, 1500)


def test_should_add_10_percent_and_floor_once_when_tiller():
    # 35·1.1 = 38.5; 35·1.25·1.1 = 48.125; 35·1.5·1.1 = 57.75; 35·2·1.1 = 77
    assert quality_prices(35, tiller=True) == QualityPrices(38, 48, 57, 77)


def test_should_apply_tiller_when_artisan_or_agriculturist_on_fruit_vegetable_or_flower():
    assert Grower(artisan=True).tiller and Grower(agriculturist=True).tiller
    assert not NOVICE.tiller
    flower = Crop(PARSNIP, produce_id="tulip", sell_price=30, kind="flower")
    assert seed_value(flower, Grower(artisan=True)).prices == QualityPrices(33, 41, 49, 66)
    coffee = Crop(COFFEE, produce_id="coffee-bean", sell_price=15, kind="other")
    assert seed_value(coffee, Grower(artisan=True), span_days=56).prices == QualityPrices(15, 18, 22, 30)


# --- harvest days --------------------------------------------------------------------------------------


def test_should_replant_when_crop_does_not_regrow():
    assert harvest_days(PARSNIP, 1, "none", False) == ([5, 9, 13, 17, 21, 25], False)


def test_should_harvest_every_regrow_days_when_crop_regrows():
    assert harvest_days(GREEN_BEAN, 1, "none", False)[0] == [11, 14, 17, 20, 23, 26]


def test_should_count_day_28_when_window_starts_later():
    assert harvest_days(PARSNIP, 20, "none", False)[0] == [24, 28]


def test_should_shorten_growth_when_using_speed_fertilizer():
    assert harvest_days(PARSNIP, 1, "speed-gro", True)[0] == [4, 7, 10, 13, 16, 19, 22, 25, 28]


def test_should_be_approximate_when_crop_has_no_phases_and_speed_fertilizer():
    assert harvest_days(NO_PHASES, 1, "speed-gro", False)[1] is True


def test_should_keep_harvesting_into_the_next_seasons_when_span_is_longer():
    days, _ = harvest_days(ANCIENT, 1, "none", False, span_days=84)
    assert days == [29, 36, 43, 50, 57, 64, 71, 78]


def test_should_count_consecutive_growing_seasons_without_wrapping_winter():
    assert season_span(["spring", "summer", "fall"], "spring") == 3
    assert season_span(["spring", "summer", "fall"], "summer") == 2
    assert season_span(["winter", "spring"], "winter") == 1
    assert season_span(["summer", "fall"], "spring") == 0


# --- window value --------------------------------------------------------------------------------------


def test_should_return_integer_totals_when_valuing_a_seed():
    v = seed_value(Crop(CAULIFLOWER, sell_price=175), NOVICE)
    assert (v.harvests, v.days, v.will_not_mature) == (2, 28, False)
    expected = 2 * gold_per_harvest(quality_prices(175), 0, quality_chances(0, 0))
    assert v.profit_total == round(expected)
    assert v.profit_per_day_tenths == round(10 * expected / 28)


def test_should_keep_growth_when_using_quality_fertilizer():
    assert seed_value(Crop(PARSNIP, sell_price=35), Grower(fertilizer="deluxe")).harvests == 6


def test_should_flag_will_not_mature_when_no_harvest_fits():
    v = seed_value(Crop(CAULIFLOWER, sell_price=175, seed_price=80), NOVICE, from_day=20)
    assert (v.harvests, v.days, v.will_not_mature) == (0, 9, True)
    assert (v.plantings, v.seed_cost, v.profit_total, v.profit_per_day_tenths) == (0, 0, 0, 0)


def test_should_not_mature_when_window_is_one_day():
    v = seed_value(Crop(PARSNIP, sell_price=35), NOVICE, from_day=28)
    assert (v.harvests, v.days, v.will_not_mature) == (0, 1, True)


def test_should_keep_harvests_without_gold_when_produce_has_no_price():
    v = seed_value(Crop(PARSNIP), NOVICE)
    assert (v.harvests, v.profit_total, v.profit_per_day_tenths) == (6, None, None)


def test_should_buy_one_seed_per_harvest_when_crop_does_not_regrow():
    v = seed_value(starfruit(), NOVICE)
    assert (v.harvests, v.plantings, v.seed_price, v.seed_cost) == (2, 2, 400, 800)
    assert v.profit_total == round(2 * STARFRUIT_HARVEST - 800)
    assert v.profit_per_day_tenths == round(10 * (2 * STARFRUIT_HARVEST - 800) / 28)


def test_should_buy_one_seed_once_when_crop_regrows():
    v = seed_value(Crop(GREEN_BEAN, sell_price=40, seed_price=60), NOVICE)
    assert (v.harvests, v.plantings, v.seed_cost) == (6, 1, 60)


def test_should_not_subtract_a_cost_when_the_seed_has_no_shop_price():
    v = seed_value(starfruit(seed_price=None), NOVICE)
    assert (v.plantings, v.seed_price, v.seed_cost) == (2, None, 0)
    assert v.profit_total == round(2 * STARFRUIT_HARVEST)


def test_should_report_negative_profit_when_seeds_cost_more_than_the_harvest():
    v = seed_value(Crop(PARSNIP, sell_price=35, seed_price=100), NOVICE, from_day=20)
    assert v.harvests == 2
    assert v.profit_total is not None and v.profit_total < 0
    assert v.profit_per_day_tenths is not None and v.profit_per_day_tenths < 0


def test_should_value_every_season_of_the_span_when_crop_lives_several_seasons():
    ancient = Crop(ANCIENT, produce_id="ancient-fruit", sell_price=550, kind="fruit")
    v = seed_value(ancient, NOVICE, span_days=84)
    assert (v.harvests, v.days, v.will_not_mature) == (8, 84, False)


# --- tea -----------------------------------------------------------------------------------------------


def tea(**changes) -> Crop:
    base = Crop(TEA, produce_id="tea-leaves", sell_price=50, kind="vegetable", bloom_only=True)
    return replace(base, **changes)


def test_should_harvest_tea_only_on_days_22_to_28():
    v = seed_value(tea(), NOVICE)
    assert (v.harvests, v.profit_total) == (7, 350)


def test_should_harvest_tea_in_the_bloom_week_of_each_season_of_the_span():
    assert seed_value(tea(), NOVICE, span_days=56).harvests == 14
    # planted on day 10: grown on day 30, then days 50–56
    assert seed_value(tea(), NOVICE, from_day=10, span_days=56).harvests == 7


def test_should_ignore_fertilizer_quality_and_agriculturist_when_tea():
    pro = Grower(fertilizer="hyper-speed-gro", farming_level=10, agriculturist=False)
    assert seed_value(tea(), pro).harvests == 7
    assert seed_value(tea(), Grower(fertilizer="deluxe", farming_level=10)).profit_total == 350


def test_should_give_seven_leaves_every_28_days_when_tea_is_continuous():
    v = continuous_value(tea(), NOVICE)
    assert (v.harvests, v.cycle_days, v.days, v.plantings) == (7, 28, 28, 0)
    assert (v.profit_total, v.profit_per_day_tenths) == (350, 125)


# --- jar and keg ---------------------------------------------------------------------------------------


def test_should_make_jelly_from_fruit_in_the_jar():
    assert jar_product("starfruit", "fruit", 750, False) == ArtisanProduct("jelly", 1550)


def test_should_raise_artisan_goods_by_40_percent_when_artisan():
    assert jar_product("starfruit", "fruit", 750, True) == ArtisanProduct("jelly", 2170)
    assert keg_product("hops", "vegetable", 25, True) == ArtisanProduct("pale-ale", 420)


def test_should_make_wine_from_fruit_in_the_keg():
    assert keg_product("starfruit", "fruit", 750, False) == ArtisanProduct("wine", 2250)


def test_should_make_juice_and_pickles_from_vegetables():
    assert keg_product("cauliflower", "vegetable", 175, False) == ArtisanProduct("juice", 393)
    assert jar_product("cauliflower", "vegetable", 175, False) == ArtisanProduct("pickles", 400)


def test_should_make_pale_ale_from_hops_and_beer_from_wheat():
    assert keg_product("hops", "vegetable", 25, False) == ArtisanProduct("pale-ale", 300)
    assert keg_product("wheat", "vegetable", 25, False) == ArtisanProduct("beer", 200)


def test_should_have_no_product_when_crop_is_not_fruit_nor_vegetable():
    assert jar_product("tulip", "flower", 30, False) is None
    assert keg_product("tulip", "flower", 30, False) is None
    assert jar_product("sweet-gem-berry", "other", 3000, False) is None


def test_should_make_pickles_from_hops_and_wheat_in_the_jar():
    assert jar_product("hops", "vegetable", 25, False) == ArtisanProduct("pickles", 100)
    assert jar_product("wheat", "vegetable", 25, False) == ArtisanProduct("pickles", 100)


def test_should_make_green_tea_from_tea_leaves_and_juice_from_rice():
    assert keg_product("tea-leaves", "vegetable", 50, False, dataset_price=100) == ArtisanProduct("green-tea", 100)
    assert keg_product("unmilled-rice", "vegetable", 30, False) == ArtisanProduct("juice", 67)


def test_should_prefer_the_dataset_price_over_the_formula():
    assert keg_product("starfruit", "fruit", 750, False, dataset_price=2000) == ArtisanProduct("wine", 2000)
    assert jar_product("starfruit", "fruit", 750, True, dataset_price=1000) == ArtisanProduct("jelly", 1400)


def test_should_brew_coffee_from_coffee_beans_at_the_price_per_bean():
    assert keg_product("coffee-bean", "other", 15, False, dataset_price=30) == ArtisanProduct("coffee", 30)
    assert jar_product("coffee-bean", "other", 15, False) is None


def test_should_count_extra_yield_and_subtract_seeds_when_valuing_jar_and_keg_per_day():
    v = seed_value(starfruit(extra_yield=0.2), NOVICE)
    assert v.prices == QualityPrices(750, 937, 1125, 1500)
    assert v.jar is not None and v.keg is not None
    assert (v.jar.product, v.keg.product) == (ArtisanProduct("jelly", 1550), ArtisanProduct("wine", 2250))
    assert v.jar.profit_per_day_tenths == round(10 * (2 * 1.2 * 1550 - 800) / 28)
    assert v.keg.profit_per_day_tenths == round(10 * (2 * 1.2 * 2250 - 800) / 28)


def test_should_leave_comparison_empty_when_produce_has_no_price():
    v = seed_value(Crop(PARSNIP, produce_id="parsnip", kind="vegetable"), NOVICE)
    assert (v.prices, v.jar, v.keg) == (None, None, None)


def test_should_give_zero_per_day_when_the_seed_does_not_mature():
    cauliflower = Crop(CAULIFLOWER, produce_id="cauliflower", sell_price=175, kind="vegetable", seed_price=80)
    v = seed_value(cauliflower, NOVICE, from_day=20)
    assert v.jar is not None and v.keg is not None
    assert (v.jar.profit_per_day_tenths, v.keg.profit_per_day_tenths) == (0, 0)


def test_should_tell_machines_per_tile_and_gain_per_machine_day():
    v = seed_value(starfruit(), NOVICE, machines=MACHINES)
    assert v.keg is not None and v.jar is not None
    # one fruit every 13 days; wine takes 7 days, jelly 3
    assert (v.keg.processing_days, v.keg.machines_per_tile_tenths) == (7, 5)
    assert (v.jar.processing_days, v.jar.machines_per_tile_tenths) == (3, 2)
    assert v.keg.gain_per_machine_day_tenths == round(10 * (2250 - STARFRUIT_HARVEST) / 7)
    assert v.jar.gain_per_machine_day_tenths == round(10 * (1550 - STARFRUIT_HARVEST) / 3)
    # with few machines, jelly beats wine
    assert v.jar.gain_per_machine_day_tenths > v.keg.gain_per_machine_day_tenths


def test_should_keep_two_kegs_busy_per_hops_tile():
    hops = Crop(HOPS, produce_id="hops", sell_price=25, kind="vegetable", seed_price=60)
    v = seed_value(hops, NOVICE, machines=MACHINES)
    assert v.keg is not None
    assert (v.keg.product.item, v.keg.machines_per_tile_tenths) == ("pale-ale", 20)


def test_should_fill_one_keg_with_five_coffee_beans():
    coffee = Crop(COFFEE, produce_id="coffee-bean", sell_price=15, extra_yield=3, artisan_prices={"kegPrice": 30})
    v = seed_value(coffee, NOVICE, span_days=56, machines=MACHINES)
    assert v.keg is not None
    # 4 beans every 2 days = 2 a day, 5 per batch of 1 day
    assert v.keg.machines_per_tile_tenths == 4
    bean = gold_per_harvest(quality_prices(15), 3, quality_chances(0, 0)) / 4
    assert v.keg.gain_per_machine_day_tenths == round(10 * 5 * (30 - bean))


def test_should_leave_machine_numbers_empty_when_the_machine_has_no_step_for_the_product():
    v = seed_value(starfruit(), NOVICE, machines=Machines(jar={}, keg={}))
    assert v.keg is not None
    assert (v.keg.processing_days, v.keg.machines_per_tile_tenths, v.keg.gain_per_machine_day_tenths) == (
        None,
        None,
        None,
    )


# --- continuous ----------------------------------------------------------------------------------------


def test_should_divide_one_harvest_by_growth_when_continuous_crop_does_not_regrow():
    # 175·0.9702 + 218·0.0198 + 262·0.01 = 176.7214 per harvest, every 12 days
    v = continuous_value(Crop(CAULIFLOWER, sell_price=175), NOVICE)
    assert (v.cycle_days, v.harvests, v.days) == (12, 1, 12)
    assert (v.profit_total, v.profit_per_day_tenths) == (177, round(10 * 176.7214 / 12))
    assert not v.will_not_mature


def test_should_divide_one_harvest_by_regrow_days_when_continuous_crop_regrows():
    # 40·0.9702 + 50·0.0198 + 60·0.01 = 40.398 every 3 days
    v = continuous_value(Crop(GREEN_BEAN, sell_price=40), NOVICE)
    assert (v.cycle_days, v.profit_per_day_tenths) == (3, round(10 * 40.398 / 3))


def test_should_buy_a_seed_every_cycle_only_when_continuous_crop_does_not_regrow():
    single = continuous_value(starfruit(), NOVICE)
    assert (single.plantings, single.seed_cost) == (1, 400)
    assert single.profit_total == round(STARFRUIT_HARVEST - 400)
    regrowing = continuous_value(Crop(GREEN_BEAN, sell_price=40, seed_price=60), NOVICE)
    assert (regrowing.plantings, regrowing.seed_cost) == (0, 0)


def test_should_shorten_continuous_cycle_with_speed_fertilizer_only_when_crop_does_not_regrow():
    assert continuous_value(Crop(CAULIFLOWER, sell_price=175), Grower("speed-gro", agriculturist=True)).cycle_days == 9
    regrowing = continuous_value(Crop(GREEN_BEAN, sell_price=40), Grower("hyper-speed-gro", agriculturist=True))
    assert regrowing.cycle_days == 3


def test_should_value_jar_and_keg_per_continuous_cycle():
    fruit = Crop(CAULIFLOWER, produce_id="starfruit", sell_price=750, kind="fruit", extra_yield=0.2)
    v = continuous_value(fruit, NOVICE)
    assert v.jar is not None and v.keg is not None
    assert v.jar.profit_per_day_tenths == round(10 * 1.2 * 1550 / 12)
    assert v.keg.profit_per_day_tenths == round(10 * 1.2 * 2250 / 12)


def test_should_have_no_continuous_value_when_produce_has_no_price():
    v = continuous_value(Crop(PARSNIP), NOVICE)
    assert (v.profit_total, v.profit_per_day_tenths, v.cycle_days) == (None, None, 4)
