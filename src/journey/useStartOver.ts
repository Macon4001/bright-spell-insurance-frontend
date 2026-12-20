'use client';

import { useRouter } from 'next/navigation';
import { useCallback } from 'react';
import { useJourney } from './JourneyProvider';
import { STEP_PATHS } from './selectors';

/** How long the page takes to fade out before the journey is cleared (see main[data-leaving]). */
const LEAVE_MS = 240;

/**
 * Start a new quote without the page jumping. Clearing the journey makes the current step
 * unreachable, so it renders nothing until the first question loads: on its own that blanks the
 * page and pulls the footer up for a moment. Instead the page fades out first, the journey is
 * cleared while nothing is showing, and the first question fades in (see .page-enter).
 */
export function useStartOver() {
  const { ops } = useJourney();
  const router = useRouter();
  return useCallback(
    (after?: () => void) => {
      const main = document.getElementById('main');
      const instant = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      main?.setAttribute('data-leaving', '');
      window.setTimeout(
        () => {
          ops.startOver();
          after?.();
          router.push(STEP_PATHS.activity);
          // The shell clears this when the new page arrives; this covers starting over from the
          // first question itself, where the address doesn't change.
          window.setTimeout(() => main?.removeAttribute('data-leaving'), 400);
        },
        instant ? 0 : LEAVE_MS,
      );
    },
    [ops, router],
  );
}
