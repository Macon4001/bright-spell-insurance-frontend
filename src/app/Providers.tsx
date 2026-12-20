'use client';

import { DemoControls } from '@/demo/DemoControls';
import { DemoProvider } from '@/demo/DemoProvider';
import { JourneyProvider } from '@/journey/JourneyProvider';
import { AppShell, ShellPlaceholder } from '@/components/AppShell';

/** Renders on the server as a placeholder card; the steps appear once the saved journey has loaded. */
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <DemoProvider>
      <JourneyProvider fallback={<ShellPlaceholder />}>
        <AppShell>{children}</AppShell>
        <DemoControls />
      </JourneyProvider>
    </DemoProvider>
  );
}
