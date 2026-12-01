import {
  forgetSession,
  hadSession,
  rememberSession,
  saveReturnPath,
  takeReturnPath,
} from './sessionMemory';

afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.restoreAllMocks();
});

describe('session memory', () => {
  it('should remember and forget that this browser had a session', () => {
    expect(hadSession()).toBe(false);
    rememberSession();
    expect(hadSession()).toBe(true);
    forgetSession();
    expect(hadSession()).toBe(false);
  });

  it('should return the saved path once when the sign-in comes back', () => {
    saveReturnPath('/fish?id=tuna');
    expect(takeReturnPath()).toBe('/fish?id=tuna');
    expect(takeReturnPath()).toBe('/');
  });

  it('should ignore a return path that leaves the site when it was tampered with', () => {
    sessionStorage.setItem('stardew.returnTo', 'https://evil.example/x');
    expect(takeReturnPath()).toBe('/');
    sessionStorage.setItem('stardew.returnTo', '//evil.example/x');
    expect(takeReturnPath()).toBe('/');
  });

  it('should never throw when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(() => rememberSession()).not.toThrow();
    expect(hadSession()).toBe(false);
    expect(() => saveReturnPath('/fish')).not.toThrow();
    expect(takeReturnPath()).toBe('/');
    expect(() => forgetSession()).not.toThrow();
  });
});
