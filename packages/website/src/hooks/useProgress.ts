import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { apiErrorMessage, useNotifications } from '../components/Notifications';
import type {
  ProgressOut,
  RecipeOut,
} from '../generated/stardew-valley-api/types.gen';
import {
  collectionMembers,
  progressSets,
  type Tracker,
  withProgress,
} from '../lib/progress';
import { useStardewValleyApi } from './useStardewValleyApi';
import { useStardewValleyApiClient } from './useStardewValleyApiClient';

/** Ids the player marked done, per tracker, as sets. */
export const useProgress = () => {
  const api = useStardewValleyApi();
  const query = useQuery(api.getMyProgress.queryOptions());
  const done = useMemo(() => progressSets(query.data), [query.data]);
  return { done, isPending: query.isPending, isError: query.isError };
};

export type ProgressToggle = {
  tracker: Tracker;
  itemId: string;
  done: boolean;
};

/**
 * Marks or unmarks one id optimistically. Each toggle is undone on its own when it fails (so
 * other toggles in flight survive), and the progress is refetched once the last one settles.
 */
export const useToggleProgress = () => {
  const api = useStardewValleyApi();
  const queryClient = useQueryClient();
  const { notifyError } = useNotifications();
  const queryKey = api.getMyProgress.queryKey();
  const client = useStardewValleyApiClient();
  const mutationKey = [...queryKey, 'toggle'];
  const apply = (toggle: ProgressToggle, done: boolean) =>
    queryClient.setQueryData<ProgressOut>(queryKey, (previous) =>
      withProgress(previous, toggle.tracker, toggle.itemId, done),
    );
  const mutation = useMutation({
    mutationKey,
    mutationFn: async (toggle: ProgressToggle) => {
      const input = { tracker: toggle.tracker, itemId: toggle.itemId };
      await (toggle.done
        ? client.markProgressDone(input)
        : client.unmarkProgressDone(input));
    },
    onMutate: async (toggle) => {
      await queryClient.cancelQueries({ queryKey });
      apply(toggle, toggle.done);
    },
    onError: (error, toggle) => {
      apply(toggle, !toggle.done);
      notifyError(apiErrorMessage(error));
    },
    onSettled: () =>
      queryClient.isMutating({ mutationKey }) === 1
        ? queryClient.invalidateQueries({ queryKey })
        : undefined,
  });
  return mutation.mutate;
};

/** Every Community Center bundle with its slots; static game data. */
export const useBundles = () => {
  const api = useStardewValleyApi();
  return useQuery({ ...api.listBundles.queryOptions(), staleTime: Infinity });
};

/** Cooking or crafting recipes that count for perfection, with ingredients; static game data. */
export const useRecipes = (kind: 'cooking' | 'crafting') => {
  const api = useStardewValleyApi();
  return useQuery({
    ...api.listRecipes.queryOptions({ kind }),
    staleTime: Infinity,
  });
};

export type MuseumItems = { artifacts: string[]; minerals: string[] };

/** Museum donations split into artifacts and minerals (by the artifacts folder). */
export const useMuseum = () => {
  const api = useStardewValleyApi();
  const staleTime = Infinity;
  const museum = useQuery({
    ...api.getGameEntity.queryOptions({ type: 'collections', id: 'museum' }),
    staleTime,
  });
  const artifacts = useQuery({
    ...api.listGameEntities.queryOptions({ type: 'artifacts' }),
    staleTime,
  });
  const data = useMemo((): MuseumItems | undefined => {
    if (!museum.data || !artifacts.data) return undefined;
    const artifactIds = new Set(artifacts.data.map((e) => e.id));
    const members = collectionMembers(museum.data.relations ?? []);
    return {
      artifacts: members.filter((id) => artifactIds.has(id)),
      minerals: members.filter((id) => !artifactIds.has(id)),
    };
  }, [museum.data, artifacts.data]);
  return {
    data,
    isPending: museum.isPending || artifacts.isPending,
    isError: museum.isError || artifacts.isError,
  };
};

/** Entities of a game folder (monster goals, achievements); static game data. */
export const useGameEntities = (type: 'monster-goals' | 'achievements') => {
  const api = useStardewValleyApi();
  return useQuery({
    ...api.listGameEntities.queryOptions({ type }),
    staleTime: Infinity,
  });
};

export type { RecipeOut };
