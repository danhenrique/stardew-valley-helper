import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { StardewValleyApiContext } from '../components/StardewValleyApiProvider';
import type { StardewValleyApiOptionsProxy } from '../generated/stardew-valley-api/options-proxy.gen';
import { useMachineSchedulePreview, useSchedulePreview } from './useGameData';
import { useIsSaving } from './useSaving';

// The previews only compute a draft's schedule: they show their own loading and must not
// tell the player something is being saved.
const setup = () => {
  const never = () => new Promise(() => {});
  const api = {
    previewSchedule: { mutationOptions: () => ({ mutationFn: never }) },
    previewMachineSchedule: { mutationOptions: () => ({ mutationFn: never }) },
  } as unknown as StardewValleyApiOptionsProxy;
  const wrapper = ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={new QueryClient()}>
      <StardewValleyApiContext.Provider value={api}>
        {children}
      </StardewValleyApiContext.Provider>
    </QueryClientProvider>
  );
  return renderHook(
    () => ({
      planting: useSchedulePreview(),
      machine: useMachineSchedulePreview(),
      saving: useIsSaving(),
    }),
    { wrapper },
  ).result;
};

describe('schedule previews', () => {
  it.each(['planting', 'machine'] as const)(
    'should leave the %s preview out of the header indicator',
    async (kind) => {
      const result = setup();
      act(() => result.current[kind].mutate({} as never));
      await waitFor(() => expect(result.current[kind].isPending).toBe(true));
      expect(result.current.saving).toBe(false);
    },
  );
});
