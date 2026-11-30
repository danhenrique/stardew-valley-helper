import type {
  PlantableOut,
  SeedValueOut,
} from '../generated/stardew-valley-api/types.gen';
import { textOf } from './messageText.spec-helpers';
import {
  bestDestination,
  buildSeedRows,
  DEFAULT_SEED_PREFS,
  formatGoldPerDay,
  formatGoldPerHarvest,
  formatGoldTotal,
  formatMachineUse,
  formatSeedCost,
  loadSeedPrefs,
  saveSeedPrefs,
} from './seedValues';

const crop = (id: string, ptBr: string): PlantableOut => ({
  id,
  name: { en: id, ptBr },
  kind: 'crop',
  seasons: ['spring'],
  growthDays: 4,
});

const value = (
  id: string,
  profitTotal: number | null,
  profitPerDayTenths: number | null,
  willNotMature = false,
): SeedValueOut => ({
  id,
  harvests: willNotMature ? 0 : 4,
  days: 28,
  plantings: willNotMature ? 0 : 4,
  seedPrice: 20,
  seedCost: willNotMature ? 0 : 80,
  profitTotal,
  profitPerDayTenths,
  willNotMature,
  approximate: false,
});

const PLANTABLES = [
  crop('wheat', 'Trigo'),
  crop('kale', 'Couve'),
  crop('melon', 'Melão'),
  crop('corn', 'Milho'),
  crop('tulip', 'Tulipa'),
  { ...crop('apple', 'Muda de Maçã'), kind: 'fruit_tree' as const },
];

const VALUES = [
  value('wheat', 300, 107),
  value('kale', 440, 157),
  value('melon', 500, 120),
  value('corn', 0, 0, true),
  value('tulip', null, null),
];

const ids = (rows: { plantable: PlantableOut }[]) =>
  rows.map((row) => row.plantable.id);

describe('buildSeedRows', () => {
  it('should put valued seeds first by gold per day, then not mature, then without value when sorting by gold per day', () => {
    expect(
      ids(buildSeedRows(PLANTABLES, VALUES, 'goldPerDay', 'pt-BR')),
    ).toEqual(['kale', 'melon', 'wheat', 'corn', 'apple', 'tulip']);
  });

  it('should order valued seeds by gold total when sorting by gold total', () => {
    expect(
      ids(buildSeedRows(PLANTABLES, VALUES, 'goldTotal', 'pt-BR')).slice(0, 3),
    ).toEqual(['melon', 'kale', 'wheat']);
  });

  it('should order every row by name when sorting by name', () => {
    expect(ids(buildSeedRows(PLANTABLES, VALUES, 'name', 'pt-BR'))).toEqual([
      'kale',
      'melon',
      'corn',
      'apple',
      'wheat',
      'tulip',
    ]);
  });

  it('should break ties and order the other groups by localized name when gold is equal', () => {
    const tied = [value('wheat', 300, 157), ...VALUES.slice(1)];
    expect(ids(buildSeedRows(PLANTABLES, tied, 'goldPerDay', 'pt-BR'))).toEqual(
      ['kale', 'wheat', 'melon', 'corn', 'apple', 'tulip'],
    );
  });

  it('should order by name only when values are undefined', () => {
    expect(
      ids(buildSeedRows(PLANTABLES, undefined, 'goldPerDay', 'pt-BR')),
    ).toEqual(ids(buildSeedRows(PLANTABLES, VALUES, 'name', 'pt-BR')));
  });

  it('should attach the value and the localized name to each row', () => {
    const kale = buildSeedRows(PLANTABLES, VALUES, 'goldPerDay', 'pt-BR')[0];
    expect(kale.name).toBe('Couve');
    expect(kale.value?.profitTotal).toBe(440);
  });
});

describe('formatters', () => {
  it('should format gold in pt-BR when showing a value', () => {
    expect(textOf(formatGoldPerDay(157, 'pt-BR'))).toBe('15,7 g/dia');
    expect(textOf(formatGoldPerDay(80, 'pt-BR'))).toBe('8,0 g/dia');
    expect(textOf(formatGoldTotal(1234, 6, 28, 'pt-BR'))).toBe(
      '1.234 g · 6 colheitas em 28 dias',
    );
    expect(textOf(formatGoldTotal(80, 1, 56, 'pt-BR'))).toBe(
      '80 g · 1 colheita em 56 dias',
    );
    expect(textOf(formatGoldPerHarvest(1234, 4, 1, 'pt-BR'))).toBe(
      '1.234 g por colheita · a cada 4 dias',
    );
    expect(textOf(formatGoldPerHarvest(80, 1, 1, 'pt-BR'))).toBe(
      '80 g por colheita · todo dia',
    );
  });

  it('should tell the harvests of a cycle when one cycle has several harvests', () => {
    expect(textOf(formatGoldPerHarvest(350, 28, 7, 'pt-BR'))).toBe(
      '350 g · 7 colheitas a cada 28 dias',
    );
  });

  it('should show a negative profit with its sign when seeds cost more than the harvest', () => {
    expect(textOf(formatGoldPerDay(-123, 'pt-BR'))).toBe('-12,3 g/dia');
    expect(textOf(formatGoldTotal(-345, 2, 9, 'pt-BR'))).toBe(
      '-345 g · 2 colheitas em 9 dias',
    );
  });
});

describe('formatSeedCost', () => {
  const base = value('starfruit', 700, 250);

  it('should show the seeds bought and their price when the seed has a shop price', () => {
    const starfruit = { ...base, plantings: 2, seedPrice: 400, seedCost: 800 };
    expect(textOf(formatSeedCost(starfruit))).toBe(
      'Sementes −800g · 2 sementes de 400g',
    );
    expect(textOf(formatSeedCost(starfruit), 'en')).toBe(
      'Seeds −800g · 2 seeds at 400g',
    );
  });

  it('should say a regrowing crop costs nothing per cycle when continuous', () => {
    const regrowing = { ...base, plantings: 0, seedPrice: 60, seedCost: 0 };
    expect(textOf(formatSeedCost(regrowing))).toBe(
      'Semente 60g · rebrota, sem custo por ciclo',
    );
  });

  it('should say nothing was subtracted when no shop sells the seed', () => {
    const free = { ...base, seedPrice: null, seedCost: 0 };
    expect(textOf(formatSeedCost(free))).toBe(
      'Semente sem preço em loja · custo não descontado',
    );
    expect(textOf(formatSeedCost(free), 'en')).toBe(
      'Seed not sold for gold · cost not subtracted',
    );
  });
});

describe('formatMachineUse', () => {
  const wine = {
    item: 'wine',
    price: 2250,
    profitPerDayTenths: 1321,
    processingDays: 7,
    machinesPerTileTenths: 5,
    gainPerMachineDayTenths: 2132,
  };

  it('should tell the machines per tile and the gain of each machine', () => {
    expect(textOf(formatMachineUse(wine, 'barril', 'pt-BR'))).toBe(
      '≈0,5 barril/pé · +213,2 g/dia por barril',
    );
    expect(textOf(formatMachineUse(wine, 'keg', 'en'), 'en')).toBe(
      '≈0.5 keg/tile · +213.2g/day per keg',
    );
  });

  it('should be null when the machine has no processing data for the product', () => {
    expect(
      formatMachineUse(
        { ...wine, machinesPerTileTenths: null, gainPerMachineDayTenths: null },
        'barril',
        'pt-BR',
      ),
    ).toBeNull();
  });
});

describe('seed prefs', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('should return the defaults when storage is empty', () => {
    expect(loadSeedPrefs()).toEqual(DEFAULT_SEED_PREFS);
  });

  it('should return the defaults when storage holds invalid JSON', () => {
    localStorage.setItem('stardew.seedPrefs', '{nope');
    expect(loadSeedPrefs()).toEqual(DEFAULT_SEED_PREFS);
  });

  it('should replace each invalid field with its default when storage holds unknown values', () => {
    localStorage.setItem(
      'stardew.seedPrefs',
      JSON.stringify({
        fertilizer: 'tree',
        farmingLevel: 99,
        sort: 'name',
        location: 'mine',
        mode: 'forever',
      }),
    );
    expect(loadSeedPrefs()).toEqual({ ...DEFAULT_SEED_PREFS, sort: 'name' });
  });

  it('should return saved prefs when they were saved', () => {
    const prefs = {
      fertilizer: 'quality',
      farmingLevel: 7,
      sort: 'goldTotal',
      location: 'greenhouse',
      mode: 'window',
    } as const;
    saveSeedPrefs(prefs);
    expect(loadSeedPrefs()).toEqual(prefs);
  });

  it('should fall back to the defaults when localStorage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(() => saveSeedPrefs(DEFAULT_SEED_PREFS)).not.toThrow();
    expect(loadSeedPrefs()).toEqual(DEFAULT_SEED_PREFS);
  });
});

const product = (item: string, profitPerDayTenths: number | null) =>
  profitPerDayTenths == null ? null : { item, price: 1, profitPerDayTenths };

const compared = (
  id: string,
  raw: number,
  jar: number | null,
  keg: number | null,
): SeedValueOut => ({
  ...value(id, raw * 10, raw),
  jar: product('jelly', jar),
  keg: product('wine', keg),
});

describe('bestPerDay sort', () => {
  it('should order by the best of raw, jar and keg gold per day', () => {
    const rows = buildSeedRows(
      PLANTABLES.slice(0, 3),
      [
        compared('wheat', 100, 120, 900),
        compared('kale', 300, 200, null),
        compared('melon', 50, 500, 400),
      ],
      'bestPerDay',
      'pt-BR',
    );
    expect(ids(rows)).toEqual(['wheat', 'melon', 'kale']);
  });
});

describe('bestDestination', () => {
  it('should pick the destination with the most gold per day, raw first on ties', () => {
    expect(bestDestination(compared('a', 100, 300, 300))).toBe('jar');
    expect(bestDestination(compared('a', 300, 300, 100))).toBe('raw');
    expect(bestDestination(compared('a', 100, null, 200))).toBe('keg');
  });

  it('should be null when no destination has a value', () => {
    expect(bestDestination(value('a', null, null))).toBeNull();
  });

  it('should pick the least negative destination when every profit is negative', () => {
    expect(bestDestination(compared('a', -50, -20, -90))).toBe('jar');
  });
});

describe('seed values in the active locale', () => {
  it('should format gold with the locale separators', () => {
    expect(formatGoldTotal(1234, 6, 28, 'en').values?.gold).toBe('1,234');
    expect(formatGoldTotal(1234, 6, 28, 'pt-BR').values?.gold).toBe('1.234');
    expect(formatGoldPerDay(157, 'en')).toEqual({
      key: 'seeds.goldPerDay',
      values: { gold: '15.7' },
    });
    expect(formatGoldPerHarvest(1234, 4, 1, 'en').values?.gold).toBe('1,234');
    expect(textOf(formatGoldPerDay(157, 'en'), 'en')).toBe('15.7g/day');
    expect(textOf(formatGoldTotal(1234, 6, 28, 'en'), 'en')).toBe(
      '1,234g · 6 harvests in 28 days',
    );
    expect(textOf(formatGoldPerHarvest(80, 1, 1, 'en'), 'en')).toBe(
      '80g per harvest · every day',
    );
    expect(textOf(formatGoldPerHarvest(1234, 4, 1, 'en'), 'en')).toBe(
      '1,234g per harvest · every 4 days',
    );
    expect(textOf(formatGoldPerHarvest(350, 28, 7, 'en'), 'en')).toBe(
      '350g · 7 harvests every 28 days',
    );
  });

  it('should name and sort the rows in the given locale', () => {
    const en = buildSeedRows(PLANTABLES, VALUES, 'name', 'en');
    expect(en.map((r) => r.name)).toEqual(
      [...en.map((r) => r.name)].sort((a, b) => a.localeCompare(b, 'en')),
    );
    expect(en.some((r) => r.name === 'melon')).toBe(true);
  });
});
