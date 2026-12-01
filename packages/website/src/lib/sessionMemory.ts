const HAD_SESSION = 'stardew.hadSession';
const RETURN_TO = 'stardew.returnTo';

const read = (storage: () => Storage, key: string): string | null => {
  try {
    return storage().getItem(key);
  } catch {
    return null;
  }
};

const write = (storage: () => Storage, key: string, value: string | null) => {
  try {
    if (value === null) storage().removeItem(key);
    else storage().setItem(key, value);
  } catch {
    // Storage blocked: the browser just does not remember it.
  }
};

/**
 * Whether this browser was signed in before. The OIDC user lives in sessionStorage, so a new tab
 * starts without it; this flag lets the site sign the player in again (through Cognito's cookie)
 * instead of treating them as a guest.
 */
export const hadSession = (): boolean =>
  read(() => localStorage, HAD_SESSION) === '1';
export const rememberSession = (): void =>
  write(() => localStorage, HAD_SESSION, '1');
export const forgetSession = (): void =>
  write(() => localStorage, HAD_SESSION, null);

/** The page to come back to after signing in (same tab, so sessionStorage). */
export const saveReturnPath = (path: string): void =>
  write(() => sessionStorage, RETURN_TO, path);

/** The saved page once, or "/"; anything that is not a path on this site is ignored. */
export const takeReturnPath = (): string => {
  const path = read(() => sessionStorage, RETURN_TO);
  write(() => sessionStorage, RETURN_TO, null);
  return path?.startsWith('/') && !path.startsWith('//') ? path : '/';
};
