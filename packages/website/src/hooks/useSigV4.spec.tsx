import { renderHook } from '@testing-library/react';
import { setTestSession } from './testSession.spec-helpers';
import { useSigV4 } from './useSigV4';

const fromPool = vi.hoisted(() => vi.fn());
vi.mock('@aws-sdk/credential-provider-cognito-identity', () => ({
  fromCognitoIdentityPool: fromPool,
}));
const auth = vi.hoisted(() => ({ value: { user: undefined as unknown } }));
vi.mock('react-oidc-context', () => ({ useAuth: () => auth.value }));
const PROPS = {
  region: 'sa-east-1',
  identityPoolId: 'sa-east-1:pool',
  userPoolId: 'sa-east-1_users',
  userPoolWebClientId: 'client',
};
vi.mock('./useRuntimeConfig', () => ({
  useRuntimeConfig: () => ({ cognitoProps: PROPS }),
}));

const CREDENTIALS = {
  accessKeyId: 'AKIDEXAMPLE',
  secretAccessKey: 'secret',
  sessionToken: 'token',
  expiration: new Date(Date.now() + 3_600_000),
};

afterEach(() => {
  vi.clearAllMocks();
  auth.value = { user: undefined };
});

describe('useSigV4', () => {
  it('should sign guest requests with guest credentials when nobody signed in', async () => {
    setTestSession('guest');
    fromPool.mockReturnValue(async () => CREDENTIALS);
    const { result } = renderHook(() => useSigV4());
    const request = await result.current.sign('https://api.test/fish', {
      method: 'GET',
    });
    expect(fromPool).toHaveBeenCalledWith({
      clientConfig: { region: 'sa-east-1' },
      identityPoolId: 'sa-east-1:pool',
    });
    expect(request.headers.get('authorization')).toContain('AKIDEXAMPLE');
  });

  it('should keep signing with the user token when signed in', async () => {
    auth.value = { user: { id_token: 'id-token', profile: { sub: 'player' } } };
    fromPool.mockReturnValue(async () => CREDENTIALS);
    const { result } = renderHook(() => useSigV4());
    await result.current.sign('https://api.test/me', { method: 'GET' });
    expect(fromPool).toHaveBeenCalledWith(
      expect.objectContaining({
        logins: {
          'cognito-idp.sa-east-1.amazonaws.com/sa-east-1_users': 'id-token',
        },
      }),
    );
  });

  it('should use guest credentials when the stored user has expired', async () => {
    // An expired user keeps its id_token, but the session is a guest one.
    setTestSession('guest');
    auth.value = { user: { id_token: 'expired', profile: { sub: 'player' } } };
    fromPool.mockReturnValue(async () => CREDENTIALS);
    const { result } = renderHook(() => useSigV4());
    await result.current.sign('https://api.test/fish', { method: 'GET' });
    expect(fromPool).toHaveBeenCalledWith({
      clientConfig: { region: 'sa-east-1' },
      identityPoolId: 'sa-east-1:pool',
    });
  });

  it('should reject the request when guest credentials fail', async () => {
    setTestSession('guest');
    fromPool.mockReturnValue(async () => {
      throw new Error('guest access disabled');
    });
    const { result } = renderHook(() => useSigV4());
    await expect(result.current.fetch('https://api.test/fish')).rejects.toThrow(
      'guest access disabled',
    );
  });
});
