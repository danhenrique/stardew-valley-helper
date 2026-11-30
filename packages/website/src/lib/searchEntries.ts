import type {
  FishOut,
  GameDateIn,
  PlantableOut,
} from '../generated/stardew-valley-api/types.gen';
import type { FixedEvent } from './events';
import { eventDaysMessage, seasonMessage } from './i18n';
import { hasIcon } from './icons';
import { type Locale, type LocalizedText, localizedText } from './locale';
import { message, type Translatable } from './message';
import type { SearchAction, SearchEntry } from './search';
import { type Shop, type ShopProgress, shopStatusToday } from './shops';
import type { Villager } from './villagers';

const icon = (id: string) => (hasIcon(id) ? { iconId: id } : {});

export const villagerEntries = (
  villagers: readonly Villager[],
): SearchEntry[] =>
  villagers.map((villager) => ({
    kind: 'villager',
    id: villager.id,
    names: villager.name,
    ...(villager.birthday && {
      detail: message('search.detail.birthday', {
        date: eventDaysMessage(villager.birthday),
      }),
    }),
    ...icon(villager.id),
    target: { to: '/{-$locale}/villagers/$id', params: { id: villager.id } },
  }));

/** `locale` picks the fish location text, which the data carries per language. */
export const fishEntries = (
  fish: readonly FishOut[],
  locale: Locale,
): SearchEntry[] =>
  fish.map((f) => ({
    kind: 'fish',
    id: f.id,
    names: f.name,
    detail: message('search.detail.fish', {
      seasons: f.seasons.map(seasonMessage),
      location: localizedText(f.location, locale) ?? '',
    }),
    ...icon(f.id),
    target: { to: '/{-$locale}/fish', search: { id: f.id } },
  }));

export const seedEntries = (
  plantables: readonly PlantableOut[],
): SearchEntry[] =>
  plantables.map((plantable) => {
    const seasons = plantable.seasons.map(seasonMessage);
    return {
      kind: 'seed',
      id: plantable.id,
      names: plantable.name,
      detail:
        plantable.growthDays == null
          ? message('search.detail.seedSeasons', { seasons })
          : message('search.detail.seed', {
              seasons,
              days: plantable.growthDays,
            }),
      ...icon(plantable.id),
      target: { to: '/{-$locale}/seeds', search: { id: plantable.id } },
    };
  });

const shopDetail = (
  shop: Shop,
  ctx: { today: GameDateIn; events: FixedEvent[]; progress: ShopProgress },
): Translatable | undefined => {
  const status = shopStatusToday(shop, ctx.today, ctx.events, ctx.progress);
  if (status.status === 'open') {
    return message('search.detail.shopOpen', {
      hours: status.hours.join(', '),
    });
  }
  if (status.status === 'closed') return message('search.detail.shopClosed');
  return shop.access;
};

export const shopEntries = (
  shops: readonly Shop[],
  ctx: { today: GameDateIn; events: FixedEvent[]; progress: ShopProgress },
): SearchEntry[] =>
  shops.map((shop) => {
    const detail = shopDetail(shop, ctx);
    return {
      kind: 'shop',
      id: shop.id,
      names: shop.name,
      ...(detail && { detail }),
      ...icon(shop.id),
      target: { to: '/{-$locale}/shops/$id', params: { id: shop.id } },
    };
  });

export const festivalEntries = (events: readonly FixedEvent[]): SearchEntry[] =>
  events
    .filter((event) => event.kind === 'festival')
    .map((event) => ({
      kind: 'festival',
      id: event.id,
      names: event.name,
      detail: eventDaysMessage(event),
      ...icon(event.refId),
      target: { to: '/{-$locale}/events/$id', params: { id: event.id } },
    }));

const ACTIONS: readonly SearchAction[] = ['addPlanting', 'addMachine'];

export const actionEntries = (
  names: Record<SearchAction, LocalizedText>,
): SearchEntry[] =>
  ACTIONS.map((action) => ({
    kind: 'action',
    id: action,
    names: names[action],
    target: { action },
  }));
