import type {
  BundleOut,
  BundleRequirementOut,
  ProgressOut,
  RelationOut,
} from '../generated/stardew-valley-api/types.gen';

export type Tracker = keyof Required<ProgressOut>;

export const TRACKERS: readonly Tracker[] = [
  'bundles',
  'museum',
  'cooking',
  'crafting',
  'monsters',
  'achievements',
];

export type ProgressDone = Record<Tracker, ReadonlySet<string>>;

/** The API lists as sets; a missing tracker is empty. */
export const progressSets = (
  progress: ProgressOut | undefined,
): ProgressDone => {
  const set = (tracker: Tracker) => new Set(progress?.[tracker] ?? []);
  return {
    bundles: set('bundles'),
    museum: set('museum'),
    cooking: set('cooking'),
    crafting: set('crafting'),
    monsters: set('monsters'),
    achievements: set('achievements'),
  };
};

/** `progress` with one id added or removed, keeping the lists sorted like the API. */
export const withProgress = (
  progress: ProgressOut | undefined,
  tracker: Tracker,
  itemId: string,
  done: boolean,
): ProgressOut => {
  const ids = new Set(progress?.[tracker] ?? []);
  if (done) ids.add(itemId);
  else ids.delete(itemId);
  return { ...progress, [tracker]: [...ids].sort() };
};

export type Count = { done: number; total: number };

export const countDone = (
  ids: readonly string[],
  done: ReadonlySet<string>,
): Count => ({
  done: ids.filter((id) => done.has(id)).length,
  total: ids.length,
});

export const percent = ({ done, total }: Count): number =>
  total === 0 ? 0 : Math.round((done / total) * 100);

// Community Center ---------------------------------------------------------------------------

export type BundleMode = 'standard' | 'remixed';

/** Rooms in the order the game shows them; unknown rooms go last. */
export const ROOM_ORDER = [
  'crafts-room',
  'pantry',
  'fish-tank',
  'boiler-room',
  'bulletin-board',
  'vault',
] as const;

/** Id of one bundle slot in the `bundles` tracker. */
export const bundleSlotId = (bundleId: string, index: number): string =>
  `${bundleId}.${index}`;

export type BundleStatus = {
  checked: number;
  required: number;
  complete: boolean;
};

export const bundleStatus = (
  bundle: BundleOut,
  done: ReadonlySet<string>,
): BundleStatus => {
  const checked = (bundle.requirements ?? []).filter((r) =>
    done.has(bundleSlotId(bundle.id, r.index)),
  ).length;
  const required = bundle.slotsRequired;
  return { checked, required, complete: checked >= required };
};

/**
 * Bundles of the mode. The Vault's gold bundles are the same in both modes, and the dataset only
 * has them as remixed, so the standard mode keeps them too.
 */
export const bundlesOfMode = (
  bundles: readonly BundleOut[],
  mode: BundleMode,
): BundleOut[] =>
  bundles.filter((bundle) =>
    mode === 'remixed'
      ? bundle.remixed
      : !bundle.remixed || bundle.roomId === 'vault',
  );

export type BundleRoom = {
  id: string;
  name: BundleOut['roomName'];
  bundles: BundleOut[];
};

const roomRank = (roomId: string): number => {
  const index = (ROOM_ORDER as readonly string[]).indexOf(roomId);
  return index === -1 ? ROOM_ORDER.length : index;
};

/** Bundles grouped by room in game order; bundles keep the API order inside a room. */
export const groupByRoom = (bundles: readonly BundleOut[]): BundleRoom[] => {
  const rooms = new Map<string, BundleRoom>();
  for (const bundle of bundles) {
    const room = rooms.get(bundle.roomId) ?? {
      id: bundle.roomId,
      name: bundle.roomName,
      bundles: [],
    };
    room.bundles.push(bundle);
    rooms.set(bundle.roomId, room);
  }
  return [...rooms.values()].sort((a, b) => roomRank(a.id) - roomRank(b.id));
};

export const bundlesCount = (
  bundles: readonly BundleOut[],
  done: ReadonlySet<string>,
): Count => ({
  done: bundles.filter((b) => bundleStatus(b, done).complete).length,
  total: bundles.length,
});

export const isGoldSlot = (requirement: BundleRequirementOut): boolean =>
  !requirement.item && requirement.gold != null;

// Museum -------------------------------------------------------------------------------------

/** Item ids of a collection, from its `MEMBER#ITEM#<id>` relations. */
export const collectionMembers = (
  relations: readonly RelationOut[],
): string[] =>
  relations
    .filter((r) => r.kind === 'Member' && r.sk.startsWith('MEMBER#ITEM#'))
    .map((r) => r.sk.slice('MEMBER#ITEM#'.length));

// Preferences --------------------------------------------------------------------------------

export type ProgressPrefs = { bundleMode: BundleMode; hideDone: boolean };

const PREFS_KEY = 'stardew.progressPrefs';
export const DEFAULT_PROGRESS_PREFS: ProgressPrefs = {
  bundleMode: 'standard',
  hideDone: false,
};

export const loadProgressPrefs = (): ProgressPrefs => {
  try {
    const stored: Partial<Record<keyof ProgressPrefs, unknown>> = JSON.parse(
      localStorage.getItem(PREFS_KEY) ?? '{}',
    );
    return {
      bundleMode: stored.bundleMode === 'remixed' ? 'remixed' : 'standard',
      hideDone: stored.hideDone === true,
    };
  } catch {
    return DEFAULT_PROGRESS_PREFS;
  }
};

export const saveProgressPrefs = (prefs: ProgressPrefs): void => {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Storage blocked (private window, quota): the choice still works for this visit.
  }
};
