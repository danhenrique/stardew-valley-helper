import { render, screen } from '@testing-library/react';
import CognitoAuth from '.';

const auth = vi.hoisted(() => ({
  value: {
    isAuthenticated: false,
    isLoading: false,
    error: undefined as Error | undefined,
    signinRedirect: vi.fn(),
  },
}));
vi.mock('react-oidc-context', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
  useAuth: () => auth.value,
}));
vi.mock('../../hooks/useRuntimeConfig', () => ({
  useRuntimeConfig: () => ({
    cognitoProps: {
      region: 'sa-east-1',
      identityPoolId: 'pool',
      userPoolId: 'sa-east-1_test',
      userPoolWebClientId: 'client',
    },
  }),
}));

const renderSite = () =>
  render(
    <CognitoAuth>
      <p>site</p>
    </CognitoAuth>,
  );

afterEach(() => {
  localStorage.clear();
  auth.value = {
    isAuthenticated: false,
    isLoading: false,
    error: undefined,
    signinRedirect: vi.fn(),
  };
});

describe('CognitoAuth', () => {
  it('should render the site without redirecting when nobody signed in', () => {
    renderSite();
    expect(screen.getByText('site')).toBeInTheDocument();
    expect(auth.value.signinRedirect).not.toHaveBeenCalled();
  });

  it('should remember the session when the player is signed in', () => {
    auth.value = { ...auth.value, isAuthenticated: true };
    renderSite();
    expect(localStorage.getItem('stardew.hadSession')).toBe('1');
  });

  it('should sign in again once when this browser had a session and none is loaded', () => {
    localStorage.setItem('stardew.hadSession', '1');
    renderSite();
    expect(auth.value.signinRedirect).toHaveBeenCalledOnce();
    // One try only: a player who leaves the login page comes back as a guest.
    expect(localStorage.getItem('stardew.hadSession')).toBeNull();
  });

  it('should keep the site when a signed-in player has an auth error', () => {
    auth.value = {
      ...auth.value,
      isAuthenticated: true,
      error: new Error('silent renew failed'),
    };
    renderSite();
    expect(screen.getByText('site')).toBeInTheDocument();
  });

  it('should keep the site for guests when the sign-in callback failed', () => {
    auth.value = { ...auth.value, error: new Error('stale state') };
    renderSite();
    expect(screen.getByText('site')).toBeInTheDocument();
    expect(auth.value.signinRedirect).not.toHaveBeenCalled();
  });
});
