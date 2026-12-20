'use client';

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore } from 'react';
import { STORAGE_KEYS, readStored, removeStored } from '@/lib/storage';
import type { FailKind } from '@/services';

export type DemoFlags = Record<FailKind, boolean>;

const STORAGE_KEY = STORAGE_KEYS.demo;
const NO_FLAGS: DemoFlags = { quote: false, recalc: false, payment: false };

type DemoContextValue = {
  flags: DemoFlags;
  /** Arm or disarm a one-off failure. */
  setFlag: (kind: FailKind, on: boolean) => void;
  /** Returns true if this call should fail, and disarms the flag so the retry succeeds. */
  consume: (kind: FailKind) => boolean;
  clear: () => void;
};

const DemoContext = createContext<DemoContextValue | null>(null);

/**
 * The demo failure switches, kept outside React and read with useSyncExternalStore. The server
 * (and hydration) sees no switches armed; the saved ones are read from localStorage when React
 * subscribes, after hydration, never during render.
 */
let flags: DemoFlags = NO_FLAGS;
let loaded = false;
const listeners = new Set<() => void>();

const flagStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    if (!loaded) {
      loaded = true;
      try {
        flags = { ...NO_FLAGS, ...(JSON.parse(readStored('demo') ?? '{}') as Partial<DemoFlags>) };
      } catch {
        flags = NO_FLAGS;
      }
      for (const l of listeners) l();
    }
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot: () => flags,
  getServerSnapshot: () => NO_FLAGS,
  set(next: DemoFlags) {
    flags = next;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage blocked: the switches still work for this visit.
    }
    for (const l of listeners) l();
  },
};

export function DemoProvider({ children }: { children: React.ReactNode }) {
  const current = useSyncExternalStore(flagStore.subscribe, flagStore.getSnapshot, flagStore.getServerSnapshot);

  const setFlag = useCallback((kind: FailKind, on: boolean) => flagStore.set({ ...flags, [kind]: on }), []);

  const consume = useCallback((kind: FailKind) => {
    const armed = flags[kind];
    if (armed) flagStore.set({ ...flags, [kind]: false });
    return armed;
  }, []);

  // Start over: disarm every switch and drop the saved copy, including any pre-rename key.
  const clear = useCallback(() => {
    flagStore.set(NO_FLAGS);
    removeStored('demo');
  }, []);

  const value = useMemo(() => ({ flags: current, setFlag, consume, clear }), [current, setFlag, consume, clear]);
  return <DemoContext value={value}>{children}</DemoContext>;
}

export function useDemo() {
  const ctx = useContext(DemoContext);
  if (!ctx) throw new Error('useDemo must be used inside DemoProvider');
  return ctx;
}
