import { journeyReducer, type JourneyAction } from './reducer';
import { deserializeJourney, serializeJourney } from './selectors';
import type { Journey } from './types';

export const JOURNEY_STORAGE_KEY = 'bright-spell-journey-v1';

/**
 * The journey, kept outside React so it can be read with useSyncExternalStore.
 *
 * On the server, and during hydration, there is no saved journey to read: the snapshot is null
 * and the page shows a placeholder. The saved journey is read from localStorage when React first
 * subscribes, which happens after hydration, never during render. Every change is written back
 * as it is made (rule 7: a reload or return visit resumes where the customer left off).
 */
let current: Journey | null = null;
const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

function load() {
  if (current !== null) return;
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(JOURNEY_STORAGE_KEY);
  } catch {
    // Storage blocked (private mode, say): start afresh and keep the journey in memory.
  }
  current = deserializeJourney(saved);
}

function save(journey: Journey) {
  try {
    localStorage.setItem(JOURNEY_STORAGE_KEY, serializeJourney(journey));
  } catch {
    // Storage full or blocked: the journey still works for this visit.
  }
}

export const journeyStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    if (current === null) {
      load();
      notify();
    }
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot: (): Journey | null => current,
  getServerSnapshot: (): Journey | null => null,

  /** The latest journey, for async operations; only called once the journey has loaded. */
  getState(): Journey {
    load();
    return current!;
  },

  /** Apply an action at once, so a second click in the same tick sees the new state, and save it. */
  dispatch(action: JourneyAction) {
    load();
    current = journeyReducer(current!, action);
    save(current);
    notify();
  },

  /** Clear the journey and its saved copy. */
  reset() {
    current = journeyReducer(journeyStore.getState(), { type: 'RESET' });
    try {
      localStorage.removeItem(JOURNEY_STORAGE_KEY);
    } catch {
      // Nothing saved to remove.
    }
    notify();
  },
};
