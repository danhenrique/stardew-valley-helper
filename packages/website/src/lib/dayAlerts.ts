import type {
  GameDateIn,
  PlantingOut,
  ProfileIn,
  Season,
} from '../generated/stardew-valley-api/types.gen';
import { eventsToday, type FixedEvent } from './events';
import { sameDate } from './gameDate';
import { SEASONS } from './i18n';

/** Something the player should know as the game day starts. */
export type DayAlert =
  | { kind: 'rain' }
  | { kind: 'festival'; event: FixedEvent }
  | { kind: 'seasonEnd'; daysLeft: number; season: Season; lost: number };

/** The season-end alert shows on the last days of the season, from this day on. */
export const SEASON_END_FROM_DAY = 25;
const LAST_DAY = 28;

/** The season that follows; winter wraps to spring (of the next year). */
export const nextSeason = (season: Season): Season =>
  SEASONS[(SEASONS.indexOf(season) + 1) % SEASONS.length];

/** Day 1 of the season after `today`'s (winter wraps to spring of the next year). */
const nextSeasonStart = (today: GameDateIn): GameDateIn => ({
  year: today.season === 'winter' ? today.year + 1 : today.year,
  season: nextSeason(today.season),
  day: 1,
});

/**
 * Plantings that die at this change of season before giving their harvest. The API already
 * computes death (`diesOn`, farm crops only) and leaves `firstHarvest` empty when the crop will
 * not mature before it dies; harvested, regrowing, ready and dead plantings are not counted.
 */
export const plantingsLostAtSeasonEnd = (
  plantings: readonly PlantingOut[],
  today: GameDateIn,
): PlantingOut[] => {
  const change = nextSeasonStart(today);
  return plantings.filter(({ schedule }) =>
    Boolean(
      schedule &&
        schedule.status === 'growing' &&
        schedule.firstHarvest == null &&
        schedule.diesOn &&
        sameDate(schedule.diesOn, change),
    ),
  );
};

/** Alerts of the day in display order: rain, festivals, end of season. */
export const dayAlerts = (input: {
  profile: Pick<ProfileIn, 'currentDate' | 'rainToday'>;
  events: FixedEvent[];
  plantings: readonly PlantingOut[];
}): DayAlert[] => {
  const { currentDate, rainToday } = input.profile;
  const alerts: DayAlert[] = [];
  if (rainToday) alerts.push({ kind: 'rain' });
  for (const event of eventsToday(input.events, currentDate)) {
    if (event.kind === 'festival') alerts.push({ kind: 'festival', event });
  }
  if (currentDate.day >= SEASON_END_FROM_DAY) {
    alerts.push({
      kind: 'seasonEnd',
      daysLeft: LAST_DAY - currentDate.day,
      season: currentDate.season,
      lost: plantingsLostAtSeasonEnd(input.plantings, currentDate).length,
    });
  }
  return alerts;
};
