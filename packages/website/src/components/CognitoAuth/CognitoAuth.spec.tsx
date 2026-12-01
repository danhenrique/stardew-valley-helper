import { render, screen } from '@testing-library/react';
import CognitoAuth from '.';

const signinRedirect = vi.fn();
vi.mock('react-oidc-context', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
  useAuth: () => ({
    isAuthenticated: false,
    isLoading: false,
    error: undefined,
    signinRedirect,
  }),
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

describe('CognitoAuth', () => {
  it('should render the site without redirecting when nobody signed in', () => {
    render(
      <CognitoAuth>
        <p>site</p>
      </CognitoAuth>,
    );
    expect(screen.getByText('site')).toBeInTheDocument();
    expect(signinRedirect).not.toHaveBeenCalled();
  });
});
