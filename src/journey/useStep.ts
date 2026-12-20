'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useJourney } from './JourneyProvider';
import { STEP_PATHS, isStepReachable, nextUnfinishedStep } from './selectors';
import type { StepId } from './types';

/**
 * Every step page calls this. If the customer can't be on this step yet (or any more),
 * we send them to the next step they haven't finished, so a reload, a bookmark or the
 * back button never shows a screen out of order or loses their place.
 */
export function useStep(step: StepId) {
  const journey = useJourney();
  const router = useRouter();
  const reachable = isStepReachable(journey.state, step);
  const target = STEP_PATHS[nextUnfinishedStep(journey.state)];
  const { dispatch } = journey;

  useEffect(() => {
    if (!reachable) router.replace(target);
    else dispatch({ type: 'SET_STEP', step });
  }, [reachable, target, step, router, dispatch]);

  return { ...journey, reachable };
}
