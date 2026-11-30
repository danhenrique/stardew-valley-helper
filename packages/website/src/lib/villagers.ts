import type {
  GameDateIn,
  GameEntityOut,
  RelationOut,
  Season,
} from '../generated/stardew-valley-api/types.gen';
import { normalizeText } from './events';
import { SEASONS } from './i18n';
import { LOCALES, type LocalizedText, localizedText } from './locale';

export type Villager = {
  id: string;
  name: LocalizedText;
  birthday?: { season: Season; day: number };
  marriageable: boolean;
};

export type VillagerFilter = 'all' | 'marriageable';
export type VillagerSort = 'birthday' | 'name';

const DAYS_PER_SEASON = 28;
const DAYS_PER_YEAR = DAYS_PER_SEASON * SEASONS.length;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const birthdayOf = (value: unknown): Villager['birthday'] => {
  if (!isRecord(value)) return undefined;
  const season = SEASONS.find((s) => s === value['season']);
  const day = value['day'];
  return season &&
    typeof day === 'number' &&
    Number.isInteger(day) &&
    day >= 1 &&
    day <= DAYS_PER_SEASON
    ? { season, day }
    : undefined;
};

/** Villagers of `/game/villagers`, with the birthday and marriage flag when the data has them. */
export const buildVillagers = (
  entities: readonly GameEntityOut[],
): Villager[] =>
  entities.map((entity) => {
    const birthday = birthdayOf(entity.attributes?.['birthday']);
    return {
      id: entity.id,
      name: entity.name,
      ...(birthday ? { birthday } : {}),
      marriageable: entity.attributes?.['marriageable'] === true,
    };
  });

const dayOfYear = (season: Season, day: number): number =>
  SEASONS.indexOf(season) * DAYS_PER_SEASON + day - 1;

/** Days from `today` to the next birthday (0 = today); the calendar repeats every year. */
export const daysUntilBirthday = (
  today: GameDateIn,
  birthday: { season: Season; day: number },
): number =>
  (dayOfYear(birthday.season, birthday.day) -
    dayOfYear(today.season, today.day) +
    DAYS_PER_YEAR) %
  DAYS_PER_YEAR;

const nameIn = (villager: Villager, locale: (typeof LOCALES)[number]) =>
  localizedText(villager.name, locale) ?? villager.id;

/**
 * Villagers matching the search (any language, accents ignored) and the filter, sorted by the
 * next birthday (villagers without one last) or by name in `locale`.
 */
export const listVillagers = (
  villagers: readonly Villager[],
  options: {
    query: string;
    filter: VillagerFilter;
    sort: VillagerSort;
    today: GameDateIn;
    locale: (typeof LOCALES)[number];
  },
): Villager[] => {
  const query = normalizeText(options.query.trim());
  const byName = (a: Villager, b: Villager) =>
    nameIn(a, options.locale).localeCompare(
      nameIn(b, options.locale),
      options.locale,
    );
  const until = (villager: Villager) =>
    villager.birthday
      ? daysUntilBirthday(options.today, villager.birthday)
      : Number.POSITIVE_INFINITY;
  return villagers
    .filter(
      (villager) =>
        (options.filter === 'all' || villager.marriageable) &&
        (!query ||
          LOCALES.some((locale) =>
            normalizeText(nameIn(villager, locale)).includes(query),
          )),
    )
    .sort((a, b) =>
      options.sort === 'name'
        ? byName(a, b)
        : until(a) - until(b) || byName(a, b),
    );
};

export type MovieTasteLevel = 'loved' | 'liked';
export type MovieTastes = Record<
  MovieTasteLevel,
  { movies: string[]; snacks: string[] }
>;

/** Movie theater tastes, from the villager's `MOVIE_TASTE#<level>#<MOVIE|ITEM>#<id>` relations. */
export const movieTastes = (relations: readonly RelationOut[]): MovieTastes => {
  const tastes: MovieTastes = {
    loved: { movies: [], snacks: [] },
    liked: { movies: [], snacks: [] },
  };
  for (const relation of relations) {
    if (relation.kind !== 'MovieTaste') continue;
    const [prefix, level, kind, ...rest] = relation.sk.split('#');
    const id = rest.join('#');
    if (prefix !== 'MOVIE_TASTE' || (level !== 'loved' && level !== 'liked'))
      continue;
    if (!id) continue;
    if (kind === 'MOVIE') tastes[level].movies.push(id);
    else if (kind === 'ITEM') tastes[level].snacks.push(id);
  }
  return tastes;
};

export const hasMovieTastes = (tastes: MovieTastes): boolean =>
  (['loved', 'liked'] as const).some(
    (level) =>
      tastes[level].movies.length > 0 || tastes[level].snacks.length > 0,
  );
