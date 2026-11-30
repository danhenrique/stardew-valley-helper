import type { GameEntityOut } from '../generated/stardew-valley-api/types.gen';
import {
  buildVillagers,
  daysUntilBirthday,
  hasMovieTastes,
  listVillagers,
  movieTastes,
  type Villager,
} from './villagers';

const entity = (
  id: string,
  attributes: Record<string, unknown>,
  en = id,
  ptBr = en,
): GameEntityOut => ({
  type: 'villagers',
  id,
  name: { en, ptBr },
  attributes,
});

describe('buildVillagers', () => {
  it('should keep a valid birthday and the marriage flag', () => {
    expect(
      buildVillagers([
        entity('ana', {
          birthday: { season: 'fall', day: 13 },
          marriageable: true,
        }),
      ]),
    ).toEqual([
      {
        id: 'ana',
        name: { en: 'ana', ptBr: 'ana' },
        birthday: { season: 'fall', day: 13 },
        marriageable: true,
      },
    ]);
  });

  it('should drop an invalid birthday and default marriageable to false', () => {
    const [villager] = buildVillagers([
      entity('x', { birthday: { season: 'monsoon', day: 40 } }),
    ]);
    expect(villager.birthday).toBeUndefined();
    expect(villager.marriageable).toBe(false);
  });
});

describe('daysUntilBirthday', () => {
  const today = { year: 1, season: 'summer' as const, day: 10 };

  it('should be 0 on the birthday', () => {
    expect(daysUntilBirthday(today, { season: 'summer', day: 10 })).toBe(0);
  });

  it('should count forward within the year', () => {
    expect(daysUntilBirthday(today, { season: 'fall', day: 1 })).toBe(19);
  });

  it('should wrap to next year for a birthday already past', () => {
    expect(daysUntilBirthday(today, { season: 'summer', day: 9 })).toBe(111);
  });
});

describe('listVillagers', () => {
  const villagers: Villager[] = [
    {
      id: 'b',
      name: { en: 'Bea', ptBr: 'Beá' },
      birthday: { season: 'spring', day: 2 },
      marriageable: true,
    },
    {
      id: 'a',
      name: { en: 'Al', ptBr: 'Al' },
      birthday: { season: 'spring', day: 5 },
      marriageable: false,
    },
    { id: 'c', name: { en: 'Cy', ptBr: 'Cy' }, marriageable: false },
  ];
  const base = {
    query: '',
    filter: 'all' as const,
    sort: 'birthday' as const,
    today: { year: 1, season: 'spring' as const, day: 3 },
    locale: 'en' as const,
  };

  it('should sort by next birthday with villagers without one last', () => {
    expect(listVillagers(villagers, base).map((v) => v.id)).toEqual([
      'a',
      'b',
      'c',
    ]);
  });

  it('should sort by name when asked', () => {
    expect(
      listVillagers(villagers, { ...base, sort: 'name' }).map((v) => v.id),
    ).toEqual(['a', 'b', 'c']);
  });

  it('should keep only marriage candidates with the filter', () => {
    expect(
      listVillagers(villagers, { ...base, filter: 'marriageable' }).map(
        (v) => v.id,
      ),
    ).toEqual(['b']);
  });

  it('should match the search in any language ignoring accents', () => {
    expect(
      listVillagers(villagers, { ...base, query: 'BEA' }).map((v) => v.id),
    ).toEqual(['b']);
  });
});

describe('movieTastes', () => {
  it('should split movies and snacks by level and ignore other relations', () => {
    const tastes = movieTastes([
      { kind: 'MovieTaste', pk: 'V', sk: 'MOVIE_TASTE#loved#MOVIE#mov' },
      { kind: 'MovieTaste', pk: 'V', sk: 'MOVIE_TASTE#liked#ITEM#popcorn' },
      { kind: 'MovieTaste', pk: 'V', sk: 'MOVIE_TASTE#hated#ITEM#x' },
      { kind: 'GiftTaste', pk: 'V', sk: 'GIFT#loves#ITEM#y' },
    ]);
    expect(tastes).toEqual({
      loved: { movies: ['mov'], snacks: [] },
      liked: { movies: [], snacks: ['popcorn'] },
    });
    expect(hasMovieTastes(tastes)).toBe(true);
    expect(hasMovieTastes(movieTastes([]))).toBe(false);
  });
});
