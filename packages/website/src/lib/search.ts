import {
  LOCALES,
  type Locale,
  type LocalizedText,
  localizedText,
} from './locale';
import type { Translatable } from './message';
import { foldText } from './text';

/** Result kinds, in the order their groups show and ties are broken. */
export const SEARCH_KINDS = [
  'villager',
  'fish',
  'seed',
  'shop',
  'festival',
  'page',
  'action',
] as const;
export type SearchKind = (typeof SEARCH_KINDS)[number];

export type SearchAction = 'addPlanting' | 'addMachine';

export type SearchTarget =
  | {
      to: string;
      params?: Record<string, string>;
      search?: Record<string, string>;
    }
  | { action: SearchAction };

export type SearchEntry = {
  kind: SearchKind;
  /** Unique within the kind. */
  id: string;
  /** Both languages are matched. */
  names: LocalizedText;
  /** Second line of the result. */
  detail?: Translatable;
  /** Game icon id, when the game has one. */
  iconId?: string;
  target: SearchTarget;
};

export type SearchHit = {
  entry: SearchEntry;
  /** Name in the UI language. */
  name: string;
  /** Set when only the other language's name matched, so the player sees why. */
  otherName?: string;
};

export type SearchGroup = { kind: SearchKind; hits: SearchHit[] };

export const PER_GROUP_LIMIT = 5;
export const TOTAL_LIMIT = 25;

const words = (text: string): string[] =>
  foldText(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

/** A query without letters or digits searches nothing (the palette shows its empty state). */
export const isBlankQuery = (query: string): boolean =>
  words(query).length === 0;

/** 3 exact, 2 starts with the query, 1 every query word is a word prefix, 0 no match. */
const scoreName = (name: string, query: string, queryWords: string[]) => {
  const folded = foldText(name);
  if (folded === query) return 3;
  if (folded.startsWith(query)) return 2;
  const nameWords = words(name);
  return queryWords.every((q) => nameWords.some((w) => w.startsWith(q)))
    ? 1
    : 0;
};

/** Entries matching the query, ranked and grouped by kind (empty for a blank query). */
export const searchEntries = (
  entries: readonly SearchEntry[],
  query: string,
  locale: Locale,
): SearchGroup[] => {
  const queryWords = words(query);
  if (queryWords.length === 0) return [];
  const folded = foldText(query);
  const other = LOCALES.find((l) => l !== locale) ?? locale;

  const scored = entries.flatMap((entry) => {
    const name = localizedText(entry.names, locale) ?? entry.id;
    const otherName = localizedText(entry.names, other);
    const own = scoreName(name, folded, queryWords);
    const viaOther =
      otherName && otherName !== name
        ? scoreName(otherName, folded, queryWords)
        : 0;
    const score = Math.max(own, viaOther);
    if (score === 0) return [];
    const hit: SearchHit =
      own === 0 && otherName ? { entry, name, otherName } : { entry, name };
    return [{ hit, score }];
  });

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      SEARCH_KINDS.indexOf(a.hit.entry.kind) -
        SEARCH_KINDS.indexOf(b.hit.entry.kind) ||
      a.hit.name.localeCompare(b.hit.name, locale),
  );

  const perKind = new Map<SearchKind, number>();
  const kept = scored
    .filter(({ hit }) => {
      const count = perKind.get(hit.entry.kind) ?? 0;
      perKind.set(hit.entry.kind, count + 1);
      return count < PER_GROUP_LIMIT;
    })
    .slice(0, TOTAL_LIMIT);

  return SEARCH_KINDS.map((kind) => ({
    kind,
    hits: kept.filter(({ hit }) => hit.entry.kind === kind).map((s) => s.hit),
  })).filter((group) => group.hits.length > 0);
};

/** A remembered choice: only the kind and id, so stored data never goes stale. */
export type RecentRef = { kind: SearchKind; id: string };

const RECENT_KEY = 'stardew.searchRecent';
const RECENT_LIMIT = 5;

const isRecentRef = (value: unknown): value is RecentRef =>
  typeof value === 'object' &&
  value !== null &&
  SEARCH_KINDS.includes((value as RecentRef).kind) &&
  typeof (value as RecentRef).id === 'string';

/** The saved recent choices; empty when storage is blocked or holds something else. */
export const loadRecent = (): RecentRef[] => {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
    return Array.isArray(value) && value.every(isRecentRef)
      ? value.slice(0, RECENT_LIMIT)
      : [];
  } catch {
    return [];
  }
};

/** The list with `ref` first, without duplicates, at most 5 long. */
export const pushRecent = (
  recent: readonly RecentRef[],
  ref: RecentRef,
): RecentRef[] =>
  [
    { kind: ref.kind, id: ref.id },
    ...recent.filter((r) => r.kind !== ref.kind || r.id !== ref.id),
  ].slice(0, RECENT_LIMIT);

export const saveRecent = (recent: readonly RecentRef[]): void => {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(recent));
  } catch {
    // Storage blocked or full: the list just lasts for this visit.
  }
};

/** The entries the refs point to, in order; refs whose data is missing are skipped. */
export const resolveRecent = (
  recent: readonly RecentRef[],
  entries: readonly SearchEntry[],
): SearchEntry[] =>
  recent.flatMap((ref) => {
    const found = entries.find((e) => e.kind === ref.kind && e.id === ref.id);
    return found ? [found] : [];
  });
