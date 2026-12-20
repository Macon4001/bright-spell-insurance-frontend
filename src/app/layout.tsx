import type { Metadata, Viewport } from 'next';
import { Barlow_Condensed, Geist, Newsreader } from 'next/font/google';
import { Suspense } from 'react';
import { RouteChrome, ShellPlaceholder } from '@/components/AppShell';
import { BRAND, THEME } from '@/theme/theme';
import { Providers } from './Providers';
import './globals.css';

const newsreader = Newsreader({
  subsets: ['latin'],
  style: ['normal', 'italic'],
  variable: '--nf-newsreader',
  display: 'swap',
});
const barlow = Barlow_Condensed({
  subsets: ['latin'],
  weight: ['500', '600'],
  variable: '--nf-barlow',
  display: 'swap',
});
const geist = Geist({ subsets: ['latin'], variable: '--nf-geist', display: 'swap' });

export const metadata: Metadata = {
  title: `${BRAND.name} | Insurance`,
  description:
    'Business insurance for independent businesses, in plain words. Get a price in minutes, change any answer, and buy cover online.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#2b3543',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="en-GB"
      data-theme={THEME}
      className={`${newsreader.variable} ${barlow.variable} ${geist.variable} antialiased`}
    >
      <body>
        <RouteChrome />
        <Suspense fallback={<ShellPlaceholder />}>
          <Providers>{children}</Providers>
        </Suspense>
      </body>
    </html>
  );
}
