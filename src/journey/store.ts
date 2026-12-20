import { journeyReducer, type JourneyAction } from './reducer';
import { deserializeJourney, serializeJourney } from './selectors';
import type { Journey } from './types';
import { STORAGE_KEYS, readStored, removeStored } from '@/lib/storage';

export const JOURNEY_STORAGE_KEY = STORAGE_KEYS.journey;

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
  // If storage is blocked this is null: start afresh and keep the journey in memory.
  current = deserializeJourney(readStored('journey'));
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

  /** Clear the journey and its saved copy, including any copy under the pre-rename key. */
  reset() {
    current = journeyReducer(journeyStore.getState(), { type: 'RESET' });
    removeStored('journey');
    notify();
  },
};
