import { useIsMutating } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

/**
 * Meta for mutations that already show their own progress (schedule previews, the farm
 * planner autosave): the header sync indicator leaves them out.
 */
export const SILENT_MUTATION = { indicator: false };

/** Scope shared by the profile saves (game day, rain, day editor), so they run one at a time. */
export const PROFILE_SCOPE = { id: 'updateProfile' };

/** True while any save the player should know about is in flight. */
export const useIsSaving = () =>
  useIsMutating({
    predicate: (mutation) => mutation.options.meta?.indicator !== false,
  }) > 0;

/**
 * True while the profile is saving, its refetch included: `useUpdateProfile` returns the
 * refetch from `onSettled`, so the mutation stays pending until the day's data is back.
 */
export const useIsSavingProfile = () =>
  useIsMutating({
    predicate: (mutation) => mutation.options.scope?.id === PROFILE_SCOPE.id,
  }) > 0;

/** Follows `flag`, but turns on only once it has held for `delayMs` (no flash on fast saves). */
export const useDelayedFlag = (flag: boolean, delayMs: number) => {
  const [delayed, setDelayed] = useState(false);
  useEffect(() => {
    if (!flag) return;
    const timer = setTimeout(() => setDelayed(true), delayMs);
    return () => {
      clearTimeout(timer);
      setDelayed(false);
    };
  }, [flag, delayMs]);
  return flag && delayed;
};
