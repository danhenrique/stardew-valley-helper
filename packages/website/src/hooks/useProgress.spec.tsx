import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import {
  StardewValleyApiClientContext,
  StardewValleyApiContext,
} from '../components/StardewValleyApiProvider';
import type { StardewValleyApi } from '../generated/stardew-valley-api/client.gen';
import type { StardewValleyApiOptionsProxy } from '../generated/stardew-valley-api/options-proxy.gen';
import type { ProgressOut } from '../generated/stardew-valley-api/types.gen';
import { useToggleProgress } from './useProgress';

const notifyError = vi.fn();
vi.mock('../components/Notifications', () => ({
  useNotifications: () => ({ notifyError, notifyUndo: vi.fn() }),
  apiErrorMessage: () => 'failed',
}));

const KEY = ['progress'];

const setup = (client: Partial<StardewValleyApi>) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  queryClient.setQueryData<ProgressOut>(KEY, { museum: ['jade'] });
  const invalidate = vi
    .spyOn(queryClient, 'invalidateQueries')
    .mockResolvedValue();
  const api = {
    getMyProgress: { queryKey: () => KEY },
  } as unknown as StardewValleyApiOptionsProxy;
  const wrapper = ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={queryClient}>
      <StardewValleyApiContext.Provider value={api}>
        <StardewValleyApiClientContext.Provider
          value={client as StardewValleyApi}
        >
          {children}
        </StardewValleyApiClientContext.Provider>
      </StardewValleyApiContext.Provider>
    </QueryClientProvider>
  );
  const { result } = renderHook(() => useToggleProgress(), { wrapper });
  return { queryClient, invalidate, toggle: result };
};

const museum = (queryClient: QueryClient) =>
  queryClient.getQueryData<ProgressOut>(KEY)?.museum;

beforeEach(() => vi.clearAllMocks());

describe('useToggleProgress', () => {
  it('should mark optimistically, call the API and refetch when done', async () => {
    const markProgressDone = vi.fn().mockResolvedValue(undefined);
    const { queryClient, invalidate, toggle } = setup({ markProgressDone });
    act(() =>
      toggle.current({ tracker: 'museum', itemId: 'amethyst', done: true }),
    );
    await waitFor(() =>
      expect(museum(queryClient)).toEqual(['amethyst', 'jade']),
    );
    await waitFor(() => expect(invalidate).toHaveBeenCalled());
    expect(markProgressDone).toHaveBeenCalledWith({
      tracker: 'museum',
      itemId: 'amethyst',
    });
  });

  it('should undo only the failed toggle and notify the error', async () => {
    const unmarkProgressDone = vi.fn().mockRejectedValue(new Error('x'));
    const markProgressDone = vi.fn().mockResolvedValue(undefined);
    const { queryClient, toggle } = setup({
      markProgressDone,
      unmarkProgressDone,
    });
    act(() => {
      toggle.current({ tracker: 'museum', itemId: 'ruby', done: true });
      toggle.current({ tracker: 'museum', itemId: 'jade', done: false });
    });
    await waitFor(() => expect(notifyError).toHaveBeenCalledWith('failed'));
    expect(museum(queryClient)).toEqual(['jade', 'ruby']);
  });
});
