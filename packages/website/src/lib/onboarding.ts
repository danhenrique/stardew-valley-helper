import type { ProfileIn } from '../generated/stardew-valley-api/types.gen';

const DONE_KEY = 'stardew.onboardingDone';

// When the browser cannot store the choice (private mode), it lasts for this visit only.
let doneThisVisit = false;

/**
 * A player who has not set anything up yet: the profile is still the API default (Spring 1,
 * Year 1, no rain, no profession or progress) and nothing is tracked. A player really on that day
 * with nothing tracked is new too, so this needs no flag from the API.
 */
export const isFreshPlayer = (me: {
  profile: ProfileIn;
  plantings: readonly unknown[];
  machines?: readonly unknown[];
}): boolean => {
  const { profile } = me;
  const { year, season, day } = profile.currentDate;
  return (
    year === 1 &&
    season === 'spring' &&
    day === 1 &&
    !profile.rainToday &&
    !profile.agriculturist &&
    !profile.artisan &&
    !profile.communityCenterRestored &&
    !profile.keyToTown &&
    !profile.boatRepaired &&
    me.plantings.length === 0 &&
    (me.machines ?? []).length === 0
  );
};

/** Whether this browser already finished or skipped the onboarding; false when storage is blocked. */
export const onboardingDone = (): boolean => {
  if (doneThisVisit) return true;
  try {
    return localStorage.getItem(DONE_KEY) === '1';
  } catch {
    return false;
  }
};

export const markOnboardingDone = (): void => {
  try {
    localStorage.setItem(DONE_KEY, '1');
  } catch {
    doneThisVisit = true;
  }
};
