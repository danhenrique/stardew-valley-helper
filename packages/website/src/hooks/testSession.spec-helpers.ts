import type { SessionStatus } from './useSession';

/**
 * The session every test sees (see test-setup.ts): signed in by default, reset after each test.
 * Guest tests call `setTestSession('guest')`.
 */
export const testSession: {
  status: SessionStatus;
  signIn: ReturnType<typeof vi.fn<() => void>>;
} = {
  status: 'signedIn',
  signIn: vi.fn(),
};

export const setTestSession = (status: SessionStatus) => {
  testSession.status = status;
};
