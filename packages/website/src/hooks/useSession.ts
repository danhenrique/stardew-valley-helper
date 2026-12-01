import { useAuth } from 'react-oidc-context';
import { saveReturnPath } from '../lib/sessionMemory';
import { useRuntimeConfig } from './useRuntimeConfig';

export type SessionStatus = 'signedIn' | 'guest' | 'loading';

/**
 * Who is using the site: a signed-in player, a guest (the guide works without an account), or a
 * session still loading. Local development without Cognito counts as signed in, as before.
 */
export const useSession = (): {
  status: SessionStatus;
  signIn: () => void;
} => {
  const auth = useAuth();
  const { cognitoProps } = useRuntimeConfig();
  const localDev = !cognitoProps && import.meta.env.MODE === 'local-dev';
  const status: SessionStatus =
    localDev || auth.isAuthenticated
      ? 'signedIn'
      : auth.isLoading
        ? 'loading'
        : 'guest';
  const signIn = () => {
    saveReturnPath(window.location.pathname + window.location.search);
    void auth.signinRedirect();
  };
  return { status, signIn };
};
