import type { ProfileOut } from '../generated/stardew-valley-api/types.gen';
import {
  DEFAULT_GUEST_PROFILE,
  guestSave,
  loadGuestProfile,
  saveGuestProfile,
} from './guestProfile';

const SUMMER_4: ProfileOut = {
  ...DEFAULT_GUEST_PROFILE,
  currentDate: { year: 2, season: 'summer', day: 4 },
  rainToday: true,
  keyToTown: true,
};

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('guest profile', () => {
  it('should start on Spring 1 of year 1 with nothing set when nothing is stored', () => {
    expect(loadGuestProfile()).toEqual({
      currentDate: { year: 1, season: 'spring', day: 1 },
      agriculturist: false,
      artisan: false,
      communityCenterRestored: false,
      keyToTown: false,
      boatRepaired: false,
      rainToday: false,
    });
  });

  it('should load the profile when it was saved', () => {
    saveGuestProfile(SUMMER_4);
    expect(localStorage.getItem('stardew.guestProfile')).not.toBeNull();
    expect(loadGuestProfile()).toEqual(SUMMER_4);
  });

  it('should fall back to the default when the stored profile is invalid', () => {
    for (const stored of [
      '{bad',
      '{"currentDate":{"year":1,"season":"monsoon","day":3}}',
      '{"currentDate":{"year":1,"season":"spring","day":40}}',
      '[]',
    ]) {
      localStorage.setItem('stardew.guestProfile', stored);
      expect(loadGuestProfile()).toEqual(DEFAULT_GUEST_PROFILE);
    }
  });

  it('should use the default and never throw when storage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(loadGuestProfile()).toEqual(DEFAULT_GUEST_PROFILE);
    expect(() => saveGuestProfile(SUMMER_4)).not.toThrow();
  });

  it('should clear rain when the date changes, like the API', () => {
    const moved = guestSave(SUMMER_4, {
      ...SUMMER_4,
      currentDate: { year: 2, season: 'summer', day: 5 },
      rainToday: true,
    });
    expect(moved.rainToday).toBe(false);
    expect(
      guestSave(SUMMER_4, { ...SUMMER_4, rainToday: true }).rainToday,
    ).toBe(true);
  });

  it('should keep the stored Artisan when the saved profile omits it', () => {
    const artisan = { ...SUMMER_4, artisan: true };
    const { artisan: _omitted, ...withoutArtisan } = artisan;
    expect(guestSave(artisan, withoutArtisan).artisan).toBe(true);
    expect(
      guestSave(artisan, { ...withoutArtisan, agriculturist: true }).artisan,
    ).toBe(false);
  });
});
