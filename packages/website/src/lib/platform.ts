/** The modifier the search shortcut uses on this device: ⌘ on Apple, Ctrl elsewhere. */
export const shortcutModifier = (): string =>
  typeof navigator !== 'undefined' &&
  /mac|iphone|ipad/i.test(navigator.platform)
    ? '⌘'
    : 'Ctrl';
