import {
  isBlankQuery,
  loadRecent,
  PER_GROUP_LIMIT,
  pushRecent,
  type RecentRef,
  resolveRecent,
  type SearchEntry,
  type SearchKind,
  saveRecent,
  searchEntries,
  TOTAL_LIMIT,
} from './search';

const entry = (
  kind: SearchKind,
  id: string,
  ptBr: string,
  en = ptBr,
): SearchEntry => ({
  kind,
  id,
  names: { ptBr, en },
  target: { to: `/${kind}/${id}` },
});

const hitNames = (groups: ReturnType<typeof searchEntries>) =>
  groups.flatMap((group) => group.hits.map((hit) => hit.name));

describe('searchEntries', () => {
  it('should find the name when the query has no accents', () => {
    const groups = searchEntries(
      [entry('fish', 'salmon', 'Salmão', 'Salmon')],
      'salmao',
      'pt-BR',
    );
    expect(groups[0].hits[0].name).toBe('Salmão');
  });

  it('should expose otherName when only the other language matches', () => {
    const entries = [entry('fish', 'tuna', 'Atum', 'Tuna')];
    const viaEnglish = searchEntries(entries, 'tuna', 'pt-BR')[0].hits[0];
    expect(viaEnglish).toMatchObject({ name: 'Atum', otherName: 'Tuna' });
    const viaPortuguese = searchEntries(entries, 'atum', 'pt-BR')[0].hits[0];
    expect(viaPortuguese.otherName).toBeUndefined();
  });

  it('should match when every query word starts a name word, hyphens included', () => {
    const entries = [entry('fish', 'stonefish', 'Peixe-pedra', 'Stonefish')];
    expect(hitNames(searchEntries(entries, 'peixe ped', 'pt-BR'))).toEqual([
      'Peixe-pedra',
    ]);
    expect(hitNames(searchEntries(entries, 'pedra', 'pt-BR'))).toEqual([
      'Peixe-pedra',
    ]);
    expect(searchEntries(entries, 'eixe', 'pt-BR')).toEqual([]);
  });

  it('should rank exact over starts-with over word-prefix when scores differ, then by kind', () => {
    const entries = [
      entry('fish', 'salmon', 'Salmão', 'Salmon'),
      entry('villager', 'sandy', 'Sandy'),
      entry('page', 'seeds', 'Sementes'),
      entry('villager', 'sam', 'Sam'),
      entry('fish', 'sam-fish', 'Grande Sam'),
    ];
    const groups = searchEntries(entries, 'sam', 'pt-BR');
    expect(groups.map((group) => group.kind)).toEqual(['villager', 'fish']);
    expect(groups[0].hits.map((hit) => hit.name)).toEqual(['Sam']);
    expect(groups[1].hits.map((hit) => hit.name)).toEqual(['Grande Sam']);

    const ranked = searchEntries(
      [
        entry('villager', 'a', 'Sam Velho'),
        entry('villager', 'b', 'Velho Sam'),
        entry('villager', 'c', 'Sam'),
      ],
      'sam',
      'pt-BR',
    );
    expect(ranked[0].hits.map((hit) => hit.name)).toEqual([
      'Sam',
      'Sam Velho',
      'Velho Sam',
    ]);
  });

  it('should cap 5 per group and 25 in total when many entries match', () => {
    const entries = [
      ...Array.from({ length: 7 }, (_, i) =>
        entry('villager', `v${i}`, `A${i}`),
      ),
      ...(
        ['fish', 'seed', 'shop', 'festival', 'page', 'action'] as const
      ).flatMap((kind) =>
        Array.from({ length: 6 }, (_, i) =>
          entry(kind, `${kind}${i}`, `A${i}`),
        ),
      ),
    ];
    const groups = searchEntries(entries, 'a', 'pt-BR');
    expect(groups[0].hits).toHaveLength(PER_GROUP_LIMIT);
    for (const group of groups) {
      expect(group.hits.length).toBeLessThanOrEqual(PER_GROUP_LIMIT);
    }
    const total = groups.reduce((sum, group) => sum + group.hits.length, 0);
    expect(total).toBe(TOTAL_LIMIT);
  });

  it('should treat the query as blank when it has no letters or digits', () => {
    expect(isBlankQuery('  ')).toBe(true);
    expect(isBlankQuery('-')).toBe(true);
    expect(isBlankQuery('a')).toBe(false);
    expect(
      searchEntries([entry('villager', 'abigail', 'Abigail')], '-', 'pt-BR'),
    ).toEqual([]);
  });
});

describe('recent searches', () => {
  const ref = (id: string): RecentRef => ({ kind: 'villager', id });

  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('should keep recent newest first, unique and capped at 5 when entries are pushed', () => {
    let recent: RecentRef[] = [];
    for (const id of ['a', 'b', 'c', 'd', 'e', 'f']) {
      recent = pushRecent(recent, ref(id));
    }
    expect(recent.map((r) => r.id)).toEqual(['f', 'e', 'd', 'c', 'b']);
    recent = pushRecent(recent, ref('d'));
    expect(recent.map((r) => r.id)).toEqual(['d', 'f', 'e', 'c', 'b']);
  });

  it('should load the saved list when it was saved before', () => {
    saveRecent([ref('abigail')]);
    expect(localStorage.getItem('stardew.searchRecent')).toBe(
      '[{"kind":"villager","id":"abigail"}]',
    );
    expect(loadRecent()).toEqual([ref('abigail')]);
  });

  it('should return no recent when storage is invalid or throws', () => {
    localStorage.setItem('stardew.searchRecent', '{bad');
    expect(loadRecent()).toEqual([]);
    localStorage.setItem('stardew.searchRecent', '[{"kind":"x","id":1}]');
    expect(loadRecent()).toEqual([]);
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(loadRecent()).toEqual([]);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    expect(() => saveRecent([ref('abigail')])).not.toThrow();
  });

  it('should skip refs when their entry is no longer loaded', () => {
    const abigail = entry('villager', 'abigail', 'Abigail');
    const tuna = entry('fish', 'tuna', 'Atum', 'Tuna');
    expect(
      resolveRecent(
        [{ kind: 'fish', id: 'tuna' }, ref('gone'), ref('abigail')],
        [abigail, tuna],
      ),
    ).toEqual([tuna, abigail]);
  });
});
