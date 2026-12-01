import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { testSession } from './hooks/testSession.spec-helpers';

// Pages read the session (signed in or guest) without an OIDC provider in tests.
vi.mock('./hooks/useSession', () => ({
  useSession: () => ({
    status: testSession.status,
    signIn: testSession.signIn,
  }),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  testSession.status = 'signedIn';
  testSession.signIn.mockReset();
});

// jsdom has no ResizeObserver; Headless UI menus and listboxes use it for positioning.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??=
  ResizeObserverStub as unknown as typeof ResizeObserver;

// jsdom has no matchMedia; next-themes reads the system color scheme with it (light by default).
window.matchMedia ??= ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: () => {},
  removeListener: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => false,
})) as typeof window.matchMedia;
