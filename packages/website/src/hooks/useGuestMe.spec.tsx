import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { StardewValleyApiContext } from '../components/StardewValleyApiProvider';
import type { StardewValleyApiOptionsProxy } from '../generated/stardew-valley-api/options-proxy.gen';
import { saveGuestProfile } from '../lib/guestProfile';
import { useMe, useUpdateProfile } from './useGameData';

const session = vi.hoisted(() => ({ status: 'guest' as string }));
vi.mock('./useSession', () => ({
  useSession: () => ({ status: session.status, signIn: vi.fn() }),
}));

const getMe = vi.fn(async () => ({ profile: {}, plantings: [] }));
const updateProfile = vi.fn();

const setup = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const api = {
    getMe: {
      queryKey: () => ['me'],
      queryOptions: () => ({ queryKey: ['me'], queryFn: getMe }),
    },
    updateProfile: {
      mutationOptions: () => ({
        mutationFn: updateProfile,
        mutationKey: ['updateProfile'],
      }),
    },
  } as unknown as StardewValleyApiOptionsProxy;
  const wrapper = ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={queryClient}>
      <StardewValleyApiContext.Provider value={api}>
        {children}
      </StardewValleyApiContext.Provider>
    </QueryClientProvider>
  );
  return { wrapper };
};

afterEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  session.status = 'guest';
});

describe('useMe for guests', () => {
  it('should serve the local profile without calling the API when the player is a guest', async () => {
    saveGuestProfile({
      currentDate: { year: 1, season: 'fall', day: 9 },
      rainToday: true,
    });
    const { wrapper } = setup();
    const { result } = renderHook(() => useMe(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toMatchObject({
      profile: { currentDate: { season: 'fall', day: 9 }, rainToday: true },
      plantings: [],
      machines: [],
    });
    expect(getMe).not.toHaveBeenCalled();
  });

  it('should keep calling the API when signed in', async () => {
    session.status = 'signedIn';
    const { wrapper } = setup();
    const { result } = renderHook(() => useMe(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(getMe).toHaveBeenCalledOnce();
  });

  it('should wait without calling the API while the session loads', () => {
    session.status = 'loading';
    const { wrapper } = setup();
    const { result } = renderHook(() => useMe(), { wrapper });
    expect(result.current.isPending).toBe(true);
    expect(getMe).not.toHaveBeenCalled();
  });
});

describe('useUpdateProfile for guests', () => {
  it('should save the guest profile and clear rain when the date changes', async () => {
    saveGuestProfile({
      currentDate: { year: 1, season: 'spring', day: 3 },
      rainToday: true,
    });
    const { wrapper } = setup();
    const { result } = renderHook(
      () => ({ me: useMe(), update: useUpdateProfile() }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.me.isSuccess).toBe(true));
    await act(async () => {
      await result.current.update.mutateAsync({
        currentDate: { year: 1, season: 'spring', day: 4 },
        rainToday: true,
      });
    });
    expect(updateProfile).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(result.current.me.data?.profile).toMatchObject({
        currentDate: { day: 4 },
        rainToday: false,
      }),
    );
    expect(
      JSON.parse(localStorage.getItem('stardew.guestProfile') ?? '{}'),
    ).toMatchObject({ currentDate: { day: 4 }, rainToday: false });
  });
});
