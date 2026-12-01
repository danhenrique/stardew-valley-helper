import type {
  MeOut,
  ProfileIn,
  ProfileOut,
} from '../generated/stardew-valley-api/types.gen';
import { sameDate } from './gameDate';
import { SEASONS } from './i18n';

const KEY = 'stardew.guestProfile';

/** Where a guest starts: the API's default profile. */
export const DEFAULT_GUEST_PROFILE: ProfileOut = {
  currentDate: { year: 1, season: 'spring', day: 1 },
  agriculturist: false,
  artisan: false,
  communityCenterRestored: false,
  keyToTown: false,
  boatRepaired: false,
  rainToday: false,
};

/** React Query key of a guest's "me": the local profile and nothing tracked. */
export const GUEST_ME_KEY = ['guest', 'me'] as const;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const validDate = (value: unknown): value is ProfileIn['currentDate'] =>
  isRecord(value) &&
  Number.isInteger(value['year']) &&
  (value['year'] as number) >= 1 &&
  SEASONS.includes(value['season'] as never) &&
  Number.isInteger(value['day']) &&
  (value['day'] as number) >= 1 &&
  (value['day'] as number) <= 28;

/** The guest's profile in this browser; the default when missing, invalid or unreadable. */
export const loadGuestProfile = (): ProfileOut => {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (!isRecord(stored) || !validDate(stored['currentDate'])) {
      return DEFAULT_GUEST_PROFILE;
    }
    const flag = (name: keyof ProfileOut) => stored[name] === true;
    return {
      currentDate: stored['currentDate'],
      agriculturist: flag('agriculturist'),
      artisan: flag('artisan') && !flag('agriculturist'),
      communityCenterRestored: flag('communityCenterRestored'),
      keyToTown: flag('keyToTown'),
      boatRepaired: flag('boatRepaired'),
      rainToday: flag('rainToday'),
    };
  } catch {
    return DEFAULT_GUEST_PROFILE;
  }
};

export const saveGuestProfile = (profile: ProfileIn): void => {
  try {
    localStorage.setItem(KEY, JSON.stringify(profile));
  } catch {
    // Storage blocked: the day lasts for this visit only (the query cache keeps it).
  }
};

/**
 * The profile a guest's save stores, with the API's rules: rain is cleared when the date changes,
 * and a save without Artisan keeps the stored one unless it picks Agriculturist.
 */
export const guestSave = (
  current: ProfileOut,
  next: ProfileIn,
): ProfileOut => ({
  currentDate: next.currentDate,
  agriculturist: Boolean(next.agriculturist),
  artisan: next.artisan ?? (Boolean(current.artisan) && !next.agriculturist),
  communityCenterRestored: Boolean(next.communityCenterRestored),
  keyToTown: Boolean(next.keyToTown),
  boatRepaired: Boolean(next.boatRepaired),
  rainToday: sameDate(current.currentDate, next.currentDate)
    ? Boolean(next.rainToday)
    : false,
});

/** A guest's "me": the local profile, no plantings and no machines. */
export const guestMe = (profile: ProfileOut = loadGuestProfile()): MeOut => ({
  profile,
  plantings: [],
  machines: [],
});
