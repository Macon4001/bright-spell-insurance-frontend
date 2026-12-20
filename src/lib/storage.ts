/**
 * Every key the app saves in the browser, under one name: bright-spell. Keys from before the
 * brand was renamed (bright-spells-…) are read once so nobody loses a saved journey, then removed.
 */
export const STORAGE_KEYS = {
  journey: 'bright-spell-journey-v1',
  demo: 'bright-spell-demo-v1',
} as const;

const LEGACY_KEYS: Record<keyof typeof STORAGE_KEYS, string> = {
  journey: 'bright-spells-journey-v1',
  demo: 'bright-spells-demo-v1',
};

/** Read a saved value, falling back to (and moving over) its pre-rename copy. */
export function readStored(name: keyof typeof STORAGE_KEYS): string | null {
  try {
    const current = localStorage.getItem(STORAGE_KEYS[name]);
    const legacy = localStorage.getItem(LEGACY_KEYS[name]);
    if (legacy !== null) {
      localStorage.removeItem(LEGACY_KEYS[name]);
      if (current === null) localStorage.setItem(STORAGE_KEYS[name], legacy);
    }
    return current ?? legacy;
  } catch {
    return null; // Storage blocked (private mode, say).
  }
}

/** Remove a saved value and any pre-rename copy of it. */
export function removeStored(name: keyof typeof STORAGE_KEYS) {
  try {
    localStorage.removeItem(STORAGE_KEYS[name]);
    localStorage.removeItem(LEGACY_KEYS[name]);
  } catch {
    // Nothing saved to remove.
  }
}
