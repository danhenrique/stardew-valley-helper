import {
  QueryClient,
  QueryClientProvider,
  useMutation,
} from '@tanstack/react-query';
import { act, screen } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { PROFILE_SCOPE, SILENT_MUTATION } from '../hooks/useSaving';
import type { Locale } from '../lib/locale';
import { renderWithIntl } from './renderWithIntl';
import { SavingProfileFade, SyncIndicator } from './SyncIndicator';

type Options = Parameters<typeof useMutation>[0];

/** Starts one never-ending mutation with `options` next to `ui`. */
const renderPending = (
  ui: React.ReactElement,
  options: Omit<Options, 'mutationFn'> = {},
  locale?: Locale,
) => {
  const Starter = ({ children }: PropsWithChildren) => {
    const mutation = useMutation({
      ...options,
      mutationFn: () => new Promise(() => {}),
    });
    return (
      <>
        <button type="button" onClick={() => mutation.mutate(undefined)}>
          start
        </button>
        {children}
      </>
    );
  };
  renderWithIntl(<Starter>{ui}</Starter>, {
    locale,
    wrapper: ({ children }) => (
      <QueryClientProvider client={new QueryClient()}>
        {children}
      </QueryClientProvider>
    ),
  });
  act(() => screen.getByRole('button', { name: 'start' }).click());
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('SyncIndicator', () => {
  it('should say it is saving once a save lasts past the delay', async () => {
    renderPending(<SyncIndicator />);
    const status = screen.getByRole('status', { name: 'Sincronização' });
    await act(async () => vi.advanceTimersByTimeAsync(150));
    expect(status).not.toHaveTextContent('Salvando…');
    await act(async () => vi.advanceTimersByTimeAsync(100));
    expect(status).toHaveTextContent('Salvando…');
    expect(status.querySelector('svg')).not.toBeNull();
  });

  it('should say it in English', async () => {
    renderPending(<SyncIndicator />, {}, 'en');
    await act(async () => vi.advanceTimersByTimeAsync(300));
    expect(
      screen.getByRole('status', { name: 'Sync status' }),
    ).toHaveTextContent('Saving…');
  });

  it('should stay quiet for a silent mutation', async () => {
    renderPending(<SyncIndicator />, { meta: SILENT_MUTATION });
    await act(async () => vi.advanceTimersByTimeAsync(300));
    expect(
      screen.getByRole('status', { name: 'Sincronização' }),
    ).toBeEmptyDOMElement();
  });
});

describe('SavingProfileFade', () => {
  it('should mark the page busy while the profile saves', async () => {
    renderPending(<SavingProfileFade>página</SavingProfileFade>, {
      scope: PROFILE_SCOPE,
    });
    const page = screen.getByText('página');
    await act(async () => vi.advanceTimersByTimeAsync(300));
    expect(page).toHaveAttribute('aria-busy', 'true');
    expect(page).toHaveClass('opacity-60');
  });

  it('should leave the page alone for other saves', async () => {
    renderPending(<SavingProfileFade>página</SavingProfileFade>);
    const page = screen.getByText('página');
    await act(async () => vi.advanceTimersByTimeAsync(300));
    expect(page).not.toHaveAttribute('aria-busy', 'true');
    expect(page).not.toHaveClass('opacity-60');
  });
});
