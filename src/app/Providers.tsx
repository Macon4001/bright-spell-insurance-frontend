'use client';

import { DemoControls } from '@/demo/DemoControls';
import { DemoProvider } from '@/demo/DemoProvider';
import { JourneyProvider } from '@/journey/JourneyProvider';

/** The steps appear once the saved journey has loaded. */
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <DemoProvider>
      <JourneyProvider fallback={null}>
        {children}
        <DemoControls />
      </JourneyProvider>
    </DemoProvider>
  );
}
