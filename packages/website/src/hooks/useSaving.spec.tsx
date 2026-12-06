import {
  QueryClient,
  QueryClientProvider,
  useMutation,
} from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import {
  PROFILE_SCOPE,
  SILENT_MUTATION,
  useDelayedFlag,
  useIsSaving,
  useIsSavingProfile,
} from './useSaving';

const deferred = () => {
  let resolve!: () => void;
  const promise = new Promise<void>((res) => {
    resolve = res;
  });
  return { promise, resolve };
};

const setup = <T,>(
  options: Parameters<typeof useMutation>[0],
  watch: () => T,
) => {
  const queryClient = new QueryClient();
  const wrapper = ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return renderHook(
    () => ({ mutation: useMutation(options), watched: watch() }),
    { wrapper },
  ).result;
};

describe('useIsSaving', () => {
  it('should be true while a mutation is in flight', async () => {
    const request = deferred();
    const result = setup({ mutationFn: () => request.promise }, useIsSaving);
    expect(result.current.watched).toBe(false);
    act(() => result.current.mutation.mutate(undefined));
    await waitFor(() => expect(result.current.watched).toBe(true));
    await act(async () => request.resolve());
    await waitFor(() => expect(result.current.watched).toBe(false));
  });

  it('should ignore a mutation marked as silent', async () => {
    const request = deferred();
    const result = setup(
      { mutationFn: () => request.promise, meta: SILENT_MUTATION },
      useIsSaving,
    );
    act(() => result.current.mutation.mutate(undefined));
    await waitFor(() => expect(result.current.mutation.isPending).toBe(true));
    expect(result.current.watched).toBe(false);
  });
});

describe('useIsSavingProfile', () => {
  it('should be true while a profile save is in flight', async () => {
    const request = deferred();
    const result = setup(
      { mutationFn: () => request.promise, scope: PROFILE_SCOPE },
      useIsSavingProfile,
    );
    act(() => result.current.mutation.mutate(undefined));
    await waitFor(() => expect(result.current.watched).toBe(true));
  });

  it('should ignore other mutations', async () => {
    const request = deferred();
    const result = setup(
      { mutationFn: () => request.promise },
      useIsSavingProfile,
    );
    act(() => result.current.mutation.mutate(undefined));
    await waitFor(() => expect(result.current.mutation.isPending).toBe(true));
    expect(result.current.watched).toBe(false);
  });
});

describe('useDelayedFlag', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('should turn on only after the delay', () => {
    const { result, rerender } = renderHook(
      ({ flag }) => useDelayedFlag(flag, 200),
      { initialProps: { flag: false } },
    );
    rerender({ flag: true });
    act(() => vi.advanceTimersByTime(199));
    expect(result.current).toBe(false);
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe(true);
  });

  it('should never turn on when the flag drops before the delay', () => {
    const { result, rerender } = renderHook(
      ({ flag }) => useDelayedFlag(flag, 200),
      { initialProps: { flag: true } },
    );
    act(() => vi.advanceTimersByTime(100));
    rerender({ flag: false });
    act(() => vi.advanceTimersByTime(200));
    expect(result.current).toBe(false);
  });

  it('should turn off at once', () => {
    const { result, rerender } = renderHook(
      ({ flag }) => useDelayedFlag(flag, 200),
      { initialProps: { flag: true } },
    );
    act(() => vi.advanceTimersByTime(200));
    expect(result.current).toBe(true);
    rerender({ flag: false });
    expect(result.current).toBe(false);
  });
});
