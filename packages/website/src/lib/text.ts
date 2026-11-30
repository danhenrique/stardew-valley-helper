/** Lower case, trimmed and without accents, for case- and accent-insensitive matching. */
export const foldText = (text: string): string =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
