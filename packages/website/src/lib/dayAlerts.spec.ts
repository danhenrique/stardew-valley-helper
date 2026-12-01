import type {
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

type Schedule = NonNullable<PlantingOut['schedule']>;

/** A planting as the API returns it: the schedule already says when (and whether) it dies. */
const planting = (id: string, schedule: Partial<Schedule>): PlantingOut =>
  ({
    id,
    seedId: id,
    schedule: {
      status: 'growing',
      firstHarvest: null,
      diesOn: null,
      harvests: [],
      ...schedule,
    },
  }) as PlantingOut;

const SUMMER_1 = { year: 1, season: 'summer', day: 1 } as const;

const input = (
  overrides: Partial<Parameters<typeof dayAlerts>[0]> = {},
): Parameters<typeof dayAlerts>[0] => ({
  profile: { currentDate: date('spring', 10), rainToday: false },
  events: [],
  plantings: [],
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
        plantings: [planting('p1', { diesOn: SUMMER_1 })],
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
  const SPRING_26 = date('spring', 26);

  it('should count a crop when it dies at this change of season before its harvest', () => {
    const lost = plantingsLostAtSeasonEnd(
      [planting('late', { status: 'growing', diesOn: SUMMER_1 })],
      SPRING_26,
    );
    expect(lost.map((p) => p.id)).toEqual(['late']);
  });

  it('should not count a crop when it was already harvested', () => {
    expect(
      plantingsLostAtSeasonEnd(
        [planting('done', { status: 'finished', diesOn: null })],
        SPRING_26,
      ),
    ).toEqual([]);
  });

  it('should not count a crop when it matures before the season ends', () => {
    expect(
      plantingsLostAtSeasonEnd(
        [
          planting('soon', {
            status: 'growing',
            firstHarvest: date('spring', 28),
            diesOn: SUMMER_1,
          }),
        ],
        SPRING_26,
      ),
    ).toEqual([]);
  });

  it('should not count regrowing, ready or dead plantings when the season ends', () => {
    expect(
      plantingsLostAtSeasonEnd(
        [
          planting('berries', { status: 'regrowing', diesOn: SUMMER_1 }),
          planting('ready', { status: 'ready', diesOn: SUMMER_1 }),
          planting('dead', { status: 'dead', diesOn: date('spring', 1) }),
        ],
        SPRING_26,
      ),
    ).toEqual([]);
  });

  it('should not count a crop when it dies at a later change of season or never', () => {
    expect(
      plantingsLostAtSeasonEnd(
        [
          planting('coffee', { diesOn: { year: 1, season: 'fall', day: 1 } }),
          planting('greenhouse', { diesOn: null }),
        ],
        SPRING_26,
      ),
    ).toEqual([]);
  });

  it('should check spring of the next year when winter ends', () => {
    expect(nextSeason('winter')).toBe('spring');
    expect(nextSeason('spring')).toBe('summer');
    const lost = plantingsLostAtSeasonEnd(
      [
        planting('root', { diesOn: { year: 2, season: 'spring', day: 1 } }),
        planting('wrongYear', {
          diesOn: { year: 1, season: 'spring', day: 1 },
        }),
      ],
      date('winter', 27),
    );
    expect(lost.map((p) => p.id)).toEqual(['root']);
  });
});
