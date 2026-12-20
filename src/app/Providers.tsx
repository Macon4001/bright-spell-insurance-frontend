'use client';

import { DemoProvider } from '@/demo/DemoProvider';
import { JourneyProvider } from '@/journey/JourneyProvider';

/** The steps appear once the saved journey has loaded. */
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <DemoProvider>
      <JourneyProvider fallback={null}>
        {children}
      </JourneyProvider>
    </DemoProvider>
  );
}
