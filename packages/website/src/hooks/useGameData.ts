import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useLocale } from 'use-intl';
import type {
  GameEntityOut,
  Location,
  MeOut,
  ProfileIn,
  ProfileOut,
  Season,
} from '../generated/stardew-valley-api/types.gen';
import { buildEvents } from '../lib/events';
import { giftTastes } from '../lib/gifts';
import {
  GUEST_ME_KEY,
  guestMe,
  guestSave,
  loadGuestProfile,
  saveGuestProfile,
} from '../lib/guestProfile';
import { buildReminders } from '../lib/reminders';
import type { ValueFertilizer, ValueMode } from '../lib/seedValues';
import { buildOffers } from '../lib/shopCatalog';
import { buildShops } from '../lib/shops';
import { buildVillagers, movieTastes } from '../lib/villagers';
import { PROFILE_SCOPE, SILENT_MUTATION } from './useSaving';
import { useSession } from './useSession';
import { useStardewValleyApi } from './useStardewValleyApi';

export const SPEED_FERTILIZER_IDS = [
  'speed-gro',
  'deluxe-speed-gro',
  'hyper-speed-gro',
] as const;

/**
 * The player's profile, plantings and machines. A guest gets a local profile and nothing tracked,
 * without calling `/me`; while the session loads, neither runs (pending).
 */
export const useMe = () => {
  const api = useStardewValleyApi();
  const { status } = useSession();
  const remote = useQuery({
    ...api.getMe.queryOptions(),
    enabled: status === 'signedIn',
  });
  const guest = useQuery({
    queryKey: GUEST_ME_KEY,
    queryFn: () => guestMe(),
    staleTime: Infinity,
    enabled: status === 'guest',
  });
  return status === 'guest' ? guest : remote;
};

/** Every seed and sapling (greenhouse lists all); season/location filtering happens client-side. */
export const usePlantables = () => {
  const api = useStardewValleyApi();
  return useQuery({
    ...api.listPlantables.queryOptions({ location: 'greenhouse' }),
    staleTime: Infinity,
  });
};

export type SeedValueParams = {
  /** Farm only; without it every crop is valued over a whole season. */
  season?: Season;
  fromDay: number;
  fertilizer: ValueFertilizer;
  farmingLevel: number;
  agriculturist: boolean;
  artisan: boolean;
  location: Location;
  mode: ValueMode;
};

/** Expected gold of each seed over a window or a continuous cycle; static per parameter set. */
export const useSeedValues = (params: SeedValueParams) => {
  const api = useStardewValleyApi();
  return useQuery({
    ...api.listSeedValues.queryOptions(params),
    staleTime: Infinity,
  });
};

/** Every fish with its catch data; static game data. */
export const useFish = () => {
  const api = useStardewValleyApi();
  return useQuery({
    ...api.listFish.queryOptions(),
    staleTime: Infinity,
  });
};

/** Machine catalog (kinds and outputs); static game data. */
export const useMachines = () => {
  const api = useStardewValleyApi();
  return useQuery({
    ...api.listMachines.queryOptions(),
    staleTime: Infinity,
  });
};

export const useFertilizers = () => {
  const api = useStardewValleyApi();
  return useQuery({
    ...api.listGameEntities.queryOptions({ type: 'fertilizers' }),
    staleTime: Infinity,
    select: (entities: GameEntityOut[]) =>
      entities.filter((entity) =>
        (SPEED_FERTILIZER_IDS as readonly string[]).includes(entity.id),
      ),
  });
};

const useInvalidateMe = () => {
  const api = useStardewValleyApi();
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries({ queryKey: api.getMe.queryKey() });
};

export const useCreatePlanting = () => {
  const api = useStardewValleyApi();
  const invalidate = useInvalidateMe();
  return useMutation({
    ...api.createPlanting.mutationOptions(),
    onSuccess: invalidate,
  });
};

export const useUpdatePlanting = () => {
  const api = useStardewValleyApi();
  const invalidate = useInvalidateMe();
  return useMutation({
    ...api.updatePlanting.mutationOptions(),
    onSuccess: invalidate,
  });
};

export const useDeletePlanting = () => {
  const api = useStardewValleyApi();
  const invalidate = useInvalidateMe();
  return useMutation({
    ...api.deletePlanting.mutationOptions(),
    onSuccess: invalidate,
  });
};

export const useCreateMachineBatch = () => {
  const api = useStardewValleyApi();
  const invalidate = useInvalidateMe();
  return useMutation({
    ...api.createMachineBatch.mutationOptions(),
    onSuccess: invalidate,
  });
};

export const useUpdateMachineBatch = () => {
  const api = useStardewValleyApi();
  const invalidate = useInvalidateMe();
  return useMutation({
    ...api.updateMachineBatch.mutationOptions(),
    onSuccess: invalidate,
  });
};

export const useDeleteMachineBatch = () => {
  const api = useStardewValleyApi();
  const invalidate = useInvalidateMe();
  return useMutation({
    ...api.deleteMachineBatch.mutationOptions(),
    onSuccess: invalidate,
  });
};

/**
 * Saves the profile optimistically, so the day in the header moves on the first click.
 * Saves run one at a time (same scope); a failure restores the previous profile, and the
 * profile is refetched once the last pending save settles.
 */
export const useUpdateProfile = () => {
  const api = useStardewValleyApi();
  const queryClient = useQueryClient();
  const { status } = useSession();
  // A guest's day lives in this browser: same contract, saved locally.
  const guest = useMutation({
    scope: PROFILE_SCOPE,
    mutationFn: async (profile: ProfileIn): Promise<ProfileOut> => {
      const current =
        queryClient.getQueryData<MeOut>(GUEST_ME_KEY)?.profile ??
        loadGuestProfile();
      const saved = guestSave(current, profile);
      saveGuestProfile(saved);
      queryClient.setQueryData<MeOut>(GUEST_ME_KEY, guestMe(saved));
      return saved;
    },
  });
  const queryKey = api.getMe.queryKey();
  const options = api.updateProfile.mutationOptions();
  const remote = useMutation({
    ...options,
    scope: PROFILE_SCOPE,
    onMutate: async (profile) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<MeOut>(queryKey);
      if (previous) {
        queryClient.setQueryData<MeOut>(queryKey, {
          ...previous,
          // Mirrors the API: a save without artisan keeps the stored value.
          profile: {
            ...profile,
            artisan: profile.artisan ?? previous.profile.artisan ?? false,
          },
        });
      }
      return { previous };
    },
    onError: (_error, _profile, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKey, context.previous);
      }
    },
    onSettled: () =>
      queryClient.isMutating({ mutationKey: options.mutationKey }) === 1
        ? queryClient.invalidateQueries({ queryKey })
        : undefined,
  });
  return status === 'guest' ? guest : remote;
};

export const useSchedulePreview = () => {
  const api = useStardewValleyApi();
  return useMutation({
    ...api.previewSchedule.mutationOptions(),
    meta: SILENT_MUTATION,
  });
};

export const useMachineSchedulePreview = () => {
  const api = useStardewValleyApi();
  return useMutation({
    ...api.previewMachineSchedule.mutationOptions(),
    meta: SILENT_MUTATION,
  });
};

/** Festivals, villager birthdays, foraging events and crop deadlines, merged into one list. */
export const useFixedEvents = () => {
  const api = useStardewValleyApi();
  const staleTime = Infinity;
  const festivals = useQuery({
    ...api.listGameEntities.queryOptions({ type: 'festivals' }),
    staleTime,
  });
  const villagers = useQuery({
    ...api.listGameEntities.queryOptions({ type: 'villagers' }),
    staleTime,
  });
  const foraging = useQuery({
    ...api.listGameEntities.queryOptions({ type: 'foraging-events' }),
    staleTime,
  });
  const plantables = usePlantables();
  const queries = [festivals, villagers, foraging, plantables];
  const data = useMemo(
    () =>
      festivals.data && villagers.data && foraging.data && plantables.data
        ? buildEvents({
            festivals: festivals.data,
            villagers: villagers.data,
            foraging: foraging.data,
            plantables: plantables.data,
          })
        : undefined,
    [festivals.data, villagers.data, foraging.data, plantables.data],
  );
  return {
    data,
    isPending: queries.some((q) => q.isPending),
    isError: queries.some((q) => q.isError),
  };
};

/** The villager's own gift tastes, every tier; fetched only when `enabled`. */
export const useVillagerGifts = (villagerId: string, enabled = true) => {
  const api = useStardewValleyApi();
  const query = useQuery({
    ...api.getGameEntity.queryOptions({ type: 'villagers', id: villagerId }),
    enabled,
    staleTime: Infinity,
  });
  const relations = query.data?.relations;
  const tastes = useMemo(() => giftTastes(relations ?? []), [relations]);
  return { status: query.status, tastes };
};

/** Whether the shops close during the festival; undefined when the data does not say. */
export const useFestivalShopsClosed = (festivalId: string) => {
  const api = useStardewValleyApi();
  const query = useQuery({
    ...api.listGameEntities.queryOptions({ type: 'festivals' }),
    staleTime: Infinity,
  });
  const closed = query.data?.find((e) => e.id === festivalId)?.attributes?.[
    'shopsClosed'
  ];
  return typeof closed === 'boolean' ? closed : undefined;
};

/** Weekly and season-start reminders (`lembretes`). */
export const useReminders = () => {
  const api = useStardewValleyApi();
  const query = useQuery({
    ...api.listGameEntities.queryOptions({ type: 'reminders' }),
    staleTime: Infinity,
  });
  const data = useMemo(
    () => (query.data ? buildReminders(query.data) : undefined),
    [query.data],
  );
  return { data, isPending: query.isPending, isError: query.isError };
};

/** Shops and their opening rules (`lojas`). */
export const useShops = () => {
  const api = useStardewValleyApi();
  const locale = useLocale();
  const query = useQuery({
    ...api.listGameEntities.queryOptions({ type: 'shops' }),
    staleTime: Infinity,
  });
  const data = useMemo(
    () => (query.data ? buildShops(query.data, locale) : undefined),
    [query.data, locale],
  );
  return { data, isPending: query.isPending, isError: query.isError };
};

/** Offers of one shop, fetched only while its catalog is shown. */
export const useShopOffers = (shopId: string, enabled: boolean) => {
  const api = useStardewValleyApi();
  const query = useQuery({
    ...api.getGameEntity.queryOptions({ type: 'shops', id: shopId }),
    enabled,
    staleTime: Infinity,
  });
  const relations = query.data?.relations;
  const offers = useMemo(() => buildOffers(relations ?? []), [relations]);
  return { status: query.status, offers };
};

/** Every villager with birthday and marriage flag; static game data. */
export const useVillagers = () => {
  const api = useStardewValleyApi();
  const query = useQuery({
    ...api.listGameEntities.queryOptions({ type: 'villagers' }),
    staleTime: Infinity,
  });
  const data = useMemo(
    () => (query.data ? buildVillagers(query.data) : undefined),
    [query.data],
  );
  return { data, isPending: query.isPending, isError: query.isError };
};

/** One villager with every gift taste and movie theater taste; `notFound` for an unknown id. */
export const useVillager = (villagerId: string) => {
  const api = useStardewValleyApi();
  const query = useQuery({
    ...api.getGameEntity.queryOptions({ type: 'villagers', id: villagerId }),
    staleTime: Infinity,
    retry: false,
  });
  const data = useMemo(() => {
    if (!query.data) return undefined;
    const relations = query.data.relations ?? [];
    const [villager] = buildVillagers([query.data]);
    return {
      villager,
      gifts: giftTastes(relations),
      movies: movieTastes(relations),
    };
  }, [query.data]);
  const notFound = (query.error as { status?: unknown } | null)?.status === 404;
  return { data, isPending: query.isPending, isError: query.isError, notFound };
};

/** Gift tastes shared by most villagers; static game data. */
export const useUniversalGifts = () => {
  const api = useStardewValleyApi();
  const query = useQuery({
    ...api.listUniversalGifts.queryOptions(),
    staleTime: Infinity,
  });
  const tastes = useMemo(() => giftTastes(query.data ?? []), [query.data]);
  return { status: query.status, tastes };
};

/** Movie names by id (movies are not part of /game/names); static game data. */
export const useMovieNames = () => {
  const api = useStardewValleyApi();
  return useQuery({
    ...api.listGameEntities.queryOptions({ type: 'movies' }),
    staleTime: Infinity,
    select: (entities: GameEntityOut[]) =>
      Object.fromEntries(entities.map((entity) => [entity.id, entity.name])),
  });
};
