import { renderHook } from '@testing-library/react';
import type * as SessionModule from './useSession';

// test-setup mocks this hook for every other test; here the real one is under test.
const { useSession } =
  await vi.importActual<typeof SessionModule>('./useSession');

const auth = vi.hoisted(() => ({
  value: {
    isAuthenticated: false,
    isLoading: false,
    signinRedirect: vi.fn(),
  },
}));
const runtime = vi.hoisted(() => ({
  value: { cognitoProps: { region: 'sa-east-1' } } as {
    cognitoProps?: { region: string };
  },
}));
vi.mock('react-oidc-context', () => ({ useAuth: () => auth.value }));
vi.mock('./useRuntimeConfig', () => ({
  useRuntimeConfig: () => runtime.value,
}));

afterEach(() => {
  auth.value = {
    isAuthenticated: false,
    isLoading: false,
    signinRedirect: vi.fn(),
  };
  runtime.value = { cognitoProps: { region: 'sa-east-1' } };
});

describe('useSession', () => {
  it('should be signed in when the user is authenticated', () => {
    auth.value = { ...auth.value, isAuthenticated: true };
    expect(renderHook(() => useSession()).result.current.status).toBe(
      'signedIn',
    );
  });

  it('should be a guest when nobody signed in', () => {
    expect(renderHook(() => useSession()).result.current.status).toBe('guest');
  });

  it('should be loading while the session loads', () => {
    auth.value = { ...auth.value, isLoading: true };
    expect(renderHook(() => useSession()).result.current.status).toBe(
      'loading',
    );
  });

  it('should count as signed in when local dev runs without Cognito', () => {
    runtime.value = {};
    vi.stubEnv('MODE', 'local-dev');
    expect(renderHook(() => useSession()).result.current.status).toBe(
      'signedIn',
    );
    vi.unstubAllEnvs();
  });

  it('should sign in through the OIDC redirect and save the current page when signIn is called', () => {
    window.history.replaceState(null, '', '/fish?id=tuna');
    const { result } = renderHook(() => useSession());
    result.current.signIn();
    expect(auth.value.signinRedirect).toHaveBeenCalledOnce();
    expect(sessionStorage.getItem('stardew.returnTo')).toBe('/fish?id=tuna');
    sessionStorage.clear();
    window.history.replaceState(null, '', '/');
  });
});
