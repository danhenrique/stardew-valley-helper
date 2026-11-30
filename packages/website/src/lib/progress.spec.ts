import type { BundleOut } from '../generated/stardew-valley-api/types.gen';
import {
  bundleSlotId,
  bundleStatus,
  bundlesCount,
  bundlesOfMode,
  collectionMembers,
  countDone,
  groupByRoom,
  loadProgressPrefs,
  percent,
  progressSets,
  saveProgressPrefs,
  withProgress,
} from './progress';

const bundle = (
  id: string,
  roomId: string,
  remixed = false,
  slots = 2,
  items = 3,
): BundleOut => ({
  id,
  roomId,
  remixed,
  slotsRequired: slots,
  requirements: Array.from({ length: items }, (_, index) => ({
    index,
    item: `item-${index}`,
    qty: 1,
  })),
});

describe('progress sets', () => {
  it('should turn every tracker into a set, empty when missing', () => {
    const sets = progressSets({ museum: ['a'] });
    expect([...sets.museum]).toEqual(['a']);
    expect(sets.bundles.size).toBe(0);
  });

  it('should add and remove ids keeping the list sorted', () => {
    const added = withProgress({ museum: ['c'] }, 'museum', 'a', true);
    expect(added.museum).toEqual(['a', 'c']);
    expect(withProgress(added, 'museum', 'c', false).museum).toEqual(['a']);
  });

  it('should count done ids and round the percentage', () => {
    const count = countDone(['a', 'b', 'c'], new Set(['a', 'x']));
    expect(count).toEqual({ done: 1, total: 3 });
    expect(percent(count)).toBe(33);
    expect(percent({ done: 0, total: 0 })).toBe(0);
  });
});

describe('bundles', () => {
  it('should be complete once the required slots are checked', () => {
    const b = bundle('spring', 'pantry', false, 2, 4);
    const one = new Set([bundleSlotId('spring', 0)]);
    expect(bundleStatus(b, one)).toEqual({
      checked: 1,
      required: 2,
      complete: false,
    });
    const two = new Set([...one, bundleSlotId('spring', 3)]);
    expect(bundleStatus(b, two).complete).toBe(true);
    expect(bundlesCount([b], two)).toEqual({ done: 1, total: 1 });
  });

  it('should keep the vault in standard mode and only remixed bundles in remixed mode', () => {
    const all = [
      bundle('a', 'pantry'),
      bundle('remix-a', 'pantry', true),
      bundle('remix-vault', 'vault', true),
    ];
    expect(bundlesOfMode(all, 'standard').map((b) => b.id)).toEqual([
      'a',
      'remix-vault',
    ]);
    expect(bundlesOfMode(all, 'remixed').map((b) => b.id)).toEqual([
      'remix-a',
      'remix-vault',
    ]);
  });

  it('should group bundles by room in game order', () => {
    const rooms = groupByRoom([
      bundle('v', 'vault'),
      bundle('x', 'unknown'),
      bundle('c', 'crafts-room'),
      bundle('p', 'pantry'),
      bundle('c2', 'crafts-room'),
    ]);
    expect(rooms.map((r) => [r.id, r.bundles.map((b) => b.id)])).toEqual([
      ['crafts-room', ['c', 'c2']],
      ['pantry', ['p']],
      ['vault', ['v']],
      ['unknown', ['x']],
    ]);
  });
});

describe('collectionMembers', () => {
  it('should read the item ids of the member relations', () => {
    expect(
      collectionMembers([
        { kind: 'Member', pk: 'COLLECTION#museum', sk: 'MEMBER#ITEM#ruby' },
        { kind: 'Other', pk: 'COLLECTION#museum', sk: 'MEMBER#ITEM#x' },
      ]),
    ).toEqual(['ruby']);
  });
});

describe('progress prefs', () => {
  beforeEach(() => localStorage.clear());

  it('should default to standard bundles showing done items', () => {
    expect(loadProgressPrefs()).toEqual({
      bundleMode: 'standard',
      hideDone: false,
    });
  });

  it('should round-trip saved prefs and ignore invalid values', () => {
    saveProgressPrefs({ bundleMode: 'remixed', hideDone: true });
    expect(loadProgressPrefs()).toEqual({
      bundleMode: 'remixed',
      hideDone: true,
    });
    localStorage.setItem('stardew.progressPrefs', '{"bundleMode":"x"}');
    expect(loadProgressPrefs().bundleMode).toBe('standard');
    localStorage.setItem('stardew.progressPrefs', 'not json');
    expect(loadProgressPrefs().hideDone).toBe(false);
  });
});
