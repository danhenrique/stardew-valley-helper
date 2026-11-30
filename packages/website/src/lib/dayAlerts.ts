import type {
  PlantableOut,
  PlantingOut,
  ProfileIn,
  Season,
} from '../generated/stardew-valley-api/types.gen';
import { eventsToday, type FixedEvent } from './events';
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

/**
 * Farm crops that die when the season changes: those that do not grow in the next season.
 * Fruit trees, the greenhouse and Ginger Island keep growing; a missing location means the farm.
 * Plantings whose plantable is not in the data are not counted.
 */
export const plantingsLostAtSeasonEnd = (
  plantings: readonly PlantingOut[],
  plantables: readonly PlantableOut[],
  season: Season,
): PlantingOut[] => {
  const next = nextSeason(season);
  return plantings.filter((planting) => {
    if ((planting.location ?? 'farm') !== 'farm') return false;
    const plantable = plantables.find((p) => p.id === planting.seedId);
    return plantable?.kind === 'crop' && !plantable.seasons.includes(next);
  });
};

/** Alerts of the day in display order: rain, festivals, end of season. */
export const dayAlerts = (input: {
  profile: Pick<ProfileIn, 'currentDate' | 'rainToday'>;
  events: FixedEvent[];
  plantings: readonly PlantingOut[];
  plantables: readonly PlantableOut[];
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
      lost: plantingsLostAtSeasonEnd(
        input.plantings,
        input.plantables,
        currentDate.season,
      ).length,
    });
  }
  return alerts;
};
