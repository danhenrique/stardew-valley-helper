import type {
  PlantableOut,
  PlantingOut,
  Season,
} from '../generated/stardew-valley-api/types.gen';
import { dayAlerts, nextSeason, plantingsLostAtSeasonEnd } from './dayAlerts';
import type { FixedEvent } from './events';

const date = (season: Season, day: number) => ({ year: 1, season, day });

const festival = (
  id: string,
  day: number,
  shopsClosed?: boolean,
): FixedEvent => ({
  id: `festival:${id}`,
  kind: 'festival',
  refId: id,
  season: 'spring',
  day,
  name: { en: id, ptBr: id },
  ...(shopsClosed !== undefined && { shopsClosed }),
});

const plantable = (
  id: string,
  seasons: Season[],
  kind: PlantableOut['kind'] = 'crop',
): PlantableOut => ({ id, kind, seasons });

const planting = (
  id: string,
  seedId: string,
  location?: PlantingOut['location'],
): PlantingOut =>
  ({
    id,
    seedId,
    ...(location && { location }),
    schedule: { status: 'growing' },
  }) as PlantingOut;

const PLANTABLES = [
  plantable('parsnip', ['spring']),
  plantable('coffee', ['spring', 'summer']),
  plantable('cherry', ['spring'], 'fruit_tree'),
  plantable('winter-root', ['winter']),
  plantable('all-year', ['spring', 'winter']),
];

const input = (
  overrides: Partial<Parameters<typeof dayAlerts>[0]> = {},
): Parameters<typeof dayAlerts>[0] => ({
  profile: { currentDate: date('spring', 10), rainToday: false },
  events: [],
  plantings: [],
  plantables: PLANTABLES,
  ...overrides,
});

describe('dayAlerts', () => {
  it('should return no alert when it is a quiet mid-season day', () => {
    expect(dayAlerts(input())).toEqual([]);
  });

  it('should add the rain alert when it rains', () => {
    expect(
      dayAlerts(
        input({
          profile: { currentDate: date('spring', 10), rainToday: true },
        }),
      ),
    ).toEqual([{ kind: 'rain' }]);
  });

  it('should add one alert per festival when festivals happen today', () => {
    const egg = festival('egg', 10, true);
    const other = festival('other', 10);
    const later = festival('later', 13);
    expect(dayAlerts(input({ events: [egg, other, later] }))).toEqual([
      { kind: 'festival', event: egg },
      { kind: 'festival', event: other },
    ]);
  });

  it('should add the season end alert from day 25 when the season is ending', () => {
    const at = (day: number) =>
      dayAlerts(
        input({
          profile: { currentDate: date('spring', day), rainToday: false },
        }),
      );
    expect(at(24)).toEqual([]);
    expect(at(25)).toEqual([
      { kind: 'seasonEnd', daysLeft: 3, season: 'spring', lost: 0 },
    ]);
    expect(at(28)).toEqual([
      { kind: 'seasonEnd', daysLeft: 0, season: 'spring', lost: 0 },
    ]);
  });

  it('should order rain, festival and season end when all happen', () => {
    const fair = festival('fair', 26);
    const alerts = dayAlerts(
      input({
        profile: { currentDate: date('spring', 26), rainToday: true },
        events: [fair],
        plantings: [planting('p1', 'parsnip', 'farm')],
      }),
    );
    expect(alerts.map((alert) => alert.kind)).toEqual([
      'rain',
      'festival',
      'seasonEnd',
    ]);
    expect(alerts[2]).toMatchObject({ lost: 1 });
  });
});

describe('plantingsLostAtSeasonEnd', () => {
  it('should count a single-season farm crop as lost when the season ends', () => {
    const lost = plantingsLostAtSeasonEnd(
      [planting('p1', 'parsnip', 'farm')],
      PLANTABLES,
      'spring',
    );
    expect(lost.map((p) => p.id)).toEqual(['p1']);
  });

  it('should keep multi-season crops, fruit trees, greenhouse and island plantings when the season ends', () => {
    expect(
      plantingsLostAtSeasonEnd(
        [
          planting('coffee', 'coffee', 'farm'),
          planting('tree', 'cherry', 'farm'),
          planting('glass', 'parsnip', 'greenhouse'),
          planting('island', 'parsnip', 'ginger-island'),
          planting('unknown', 'not-in-data', 'farm'),
        ],
        PLANTABLES,
        'spring',
      ),
    ).toEqual([]);
  });

  it('should count a planting without location as farm when it has none', () => {
    expect(
      plantingsLostAtSeasonEnd(
        [planting('p1', 'parsnip')],
        PLANTABLES,
        'spring',
      ),
    ).toHaveLength(1);
  });

  it('should check spring when winter ends', () => {
    expect(nextSeason('winter')).toBe('spring');
    expect(nextSeason('spring')).toBe('summer');
    const lost = plantingsLostAtSeasonEnd(
      [
        planting('root', 'winter-root', 'farm'),
        planting('all', 'all-year', 'farm'),
      ],
      PLANTABLES,
      'winter',
    );
    expect(lost.map((p) => p.id)).toEqual(['root']);
  });
});
