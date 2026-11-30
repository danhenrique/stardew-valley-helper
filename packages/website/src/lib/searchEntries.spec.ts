import {
  FISH,
  PLANTABLES,
  TEST_FESTIVAL,
  TEST_VILLAGER,
} from '../components/testData';
import type { GameEntityOut } from '../generated/stardew-valley-api/types.gen';
import { buildEvents } from './events';
import { eventDaysMessage, seasonMessage } from './i18n';
import { message } from './message';
import {
  actionEntries,
  festivalEntries,
  fishEntries,
  seedEntries,
  shopEntries,
  villagerEntries,
} from './searchEntries';
import { buildShops } from './shops';
import { buildVillagers } from './villagers';

const SPRING_1 = { year: 1, season: 'spring', day: 1 } as const;
const DRY: Parameters<typeof shopEntries>[1]['progress'] = {
  communityCenterRestored: false,
  keyToTown: false,
  boatRepaired: false,
  rainToday: false,
};

describe('villagerEntries', () => {
  it('should link to the villager page with the birthday when built', () => {
    const [entry] = villagerEntries(buildVillagers([TEST_VILLAGER]));
    expect(entry).toMatchObject({
      kind: 'villager',
      id: 'test-villager',
      names: { en: 'Test Villager', ptBr: 'Aldeão Teste' },
      target: {
        to: '/{-$locale}/villagers/$id',
        params: { id: 'test-villager' },
      },
      detail: message('search.detail.birthday', {
        date: eventDaysMessage({ season: 'spring', day: 5 }),
      }),
    });
  });
});

describe('fishEntries', () => {
  it('should link to the fish drawer with seasons and location when built', () => {
    const [crab] = fishEntries(FISH, 'pt-BR');
    expect(crab).toMatchObject({
      kind: 'fish',
      id: 'test-crab',
      target: { to: '/{-$locale}/fish', search: { id: 'test-crab' } },
      detail: message('search.detail.fish', {
        seasons: ['spring', 'summer', 'fall', 'winter'].map((s) =>
          seasonMessage(s as 'spring'),
        ),
        location: 'Oceano',
      }),
    });
  });
});

describe('seedEntries', () => {
  it('should link to the seed card with seasons and growth days when built', () => {
    const [berry] = seedEntries(PLANTABLES);
    expect(berry).toMatchObject({
      kind: 'seed',
      id: 'test-berry-seeds',
      target: { to: '/{-$locale}/seeds', search: { id: 'test-berry-seeds' } },
      detail: message('search.detail.seed', {
        seasons: [seasonMessage('spring')],
        days: 8,
      }),
    });
  });

  it('should show only the seasons when the growth days are unknown', () => {
    const [entry] = seedEntries([
      { id: 'x', kind: 'crop', seasons: ['fall'], growthDays: null },
    ]);
    expect(entry.detail).toEqual(
      message('search.detail.seedSeasons', {
        seasons: [seasonMessage('fall')],
      }),
    );
  });
});

describe('shopEntries', () => {
  const shop = (
    id: string,
    attributes: Record<string, unknown>,
  ): GameEntityOut => ({
    type: 'shops',
    id,
    name: { en: id, ptBr: id },
    attributes,
  });
  const ctx = { today: SPRING_1, events: [], progress: DRY };

  it('should show the hours when the shop is open today', () => {
    const shops = buildShops(
      [
        shop('test-open', {
          schedule: { hours: { open: '09:00', close: '17:00' } },
        }),
      ],
      'pt-BR',
    );
    const [entry] = shopEntries(shops, ctx);
    expect(entry).toMatchObject({
      kind: 'shop',
      target: { to: '/{-$locale}/shops/$id', params: { id: 'test-open' } },
      detail: message('search.detail.shopOpen', { hours: '9:00–17:00' }),
    });
  });

  it('should say closed today when the shop is closed', () => {
    const shops = buildShops(
      [
        shop('test-closed', {
          schedule: {
            hours: { open: '09:00', close: '17:00' },
            closedDays: ['mon'],
          },
        }),
      ],
      'pt-BR',
    );
    const [entry] = shopEntries(shops, ctx);
    expect(entry.detail).toEqual(message('search.detail.shopClosed'));
  });

  it('should show the access text when the shop has no schedule', () => {
    const shops = buildShops(
      [shop('test-krobus', { access: { en: 'Sewers', ptBr: 'Esgoto' } })],
      'pt-BR',
    );
    const [entry] = shopEntries(shops, ctx);
    expect(entry.detail).toBe('Esgoto');
  });
});

describe('festivalEntries', () => {
  it('should keep only festivals and link to the event page when built', () => {
    const events = buildEvents({
      festivals: [TEST_FESTIVAL],
      villagers: [TEST_VILLAGER],
      foraging: [],
      plantables: [],
    });
    const entries = festivalEntries(events);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      kind: 'festival',
      id: 'festival:test-festival',
      target: {
        to: '/{-$locale}/events/$id',
        params: { id: 'festival:test-festival' },
      },
      detail: eventDaysMessage({ season: 'spring', day: 13, endDay: 14 }),
    });
  });
});

describe('actionEntries', () => {
  it('should build the two add actions when given their names', () => {
    const entries = actionEntries({
      addPlanting: { en: 'Add planting', ptBr: 'Adicionar plantio' },
      addMachine: { en: 'Add machine', ptBr: 'Adicionar máquina' },
    });
    expect(entries.map((e) => [e.kind, e.id, e.target])).toEqual([
      ['action', 'addPlanting', { action: 'addPlanting' }],
      ['action', 'addMachine', { action: 'addMachine' }],
    ]);
  });
});
