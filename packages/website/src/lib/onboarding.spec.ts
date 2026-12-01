import type { ProfileIn } from '../generated/stardew-valley-api/types.gen';
import {
  isFreshPlayer,
  markOnboardingDone,
  onboardingDone,
} from './onboarding';

const DEFAULT: ProfileIn = {
  currentDate: { year: 1, season: 'spring', day: 1 },
  agriculturist: false,
  artisan: false,
  communityCenterRestored: false,
  keyToTown: false,
  boatRepaired: false,
  rainToday: false,
};

const fresh = (
  profile: Partial<ProfileIn> = {},
  plantings: unknown[] = [],
  machines: unknown[] = [],
) =>
  isFreshPlayer({ profile: { ...DEFAULT, ...profile }, plantings, machines });

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('isFreshPlayer', () => {
  it('should treat the default profile with nothing tracked as fresh', () => {
    expect(fresh()).toBe(true);
    expect(isFreshPlayer({ profile: DEFAULT, plantings: [] })).toBe(true);
  });

  it('should not be fresh when the date, a flag or rain differs from the default', () => {
    expect(fresh({ currentDate: { year: 1, season: 'spring', day: 2 } })).toBe(
      false,
    );
    expect(fresh({ currentDate: { year: 2, season: 'spring', day: 1 } })).toBe(
      false,
    );
    expect(fresh({ currentDate: { year: 1, season: 'summer', day: 1 } })).toBe(
      false,
    );
    expect(fresh({ agriculturist: true })).toBe(false);
    expect(fresh({ artisan: true })).toBe(false);
    expect(fresh({ communityCenterRestored: true })).toBe(false);
    expect(fresh({ keyToTown: true })).toBe(false);
    expect(fresh({ boatRepaired: true })).toBe(false);
    expect(fresh({ rainToday: true })).toBe(false);
  });

  it('should not be fresh when there is a planting or a machine', () => {
    expect(fresh({}, [{ id: 'p1' }])).toBe(false);
    expect(fresh({}, [], [{ id: 'm1' }])).toBe(false);
  });
});

describe('onboarding storage', () => {
  it('should remember the onboarding when it is marked done', () => {
    expect(onboardingDone()).toBe(false);
    markOnboardingDone();
    expect(localStorage.getItem('stardew.onboardingDone')).toBe('1');
    expect(onboardingDone()).toBe(true);
  });

  it('should read not done and never throw when storage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(onboardingDone()).toBe(false);
    expect(() => markOnboardingDone()).not.toThrow();
  });

  it('should stay done for this visit when storage cannot keep it', async () => {
    vi.resetModules();
    const fresh = await import('./onboarding');
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(fresh.onboardingDone()).toBe(false);
    fresh.markOnboardingDone();
    expect(fresh.onboardingDone()).toBe(true);
  });
});
