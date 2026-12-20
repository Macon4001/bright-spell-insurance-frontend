'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useJourney } from '@/journey/JourneyProvider';
import { STEP_PATHS, nextUnfinishedStep } from '@/journey/selectors';

/** No landing page: new visitors go straight to the first question; returning ones resume. */
export default function Home() {
  const { state } = useJourney();
  const router = useRouter();
  const target = STEP_PATHS[nextUnfinishedStep(state)];
  useEffect(() => {
    router.replace(target);
  }, [router, target]);
  return (
    <p className="label-caps text-paper" role="status">
      Opening your quote…
    </p>
  );
}
