'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useJourney } from '@/journey/JourneyProvider';
import { BRAND } from '@/theme/theme';
import { Logo } from './Logo';
import { Masthead, Paper } from './ui';
import { SkyBackdrop, type RainbowLevel, type Sky } from './Sky';

export type { Sky };

/** The sky clears as the quote does. Each step has its own weather. */
const ROUTE_WEATHER: Record<string, { sky: Sky; weather: string; rainbow?: RainbowLevel }> = {
  '/quote/activity': { sky: 'storm', weather: 'Today: storms, clearing later' },
  '/quote/business': { sky: 'rain', weather: 'Heavy showers' },
  '/quote/cover': { sky: 'clearing', weather: 'Light rain, clearing' },
  '/quote/details': { sky: 'bright', weather: 'Bright spells' },
  '/quote/summary': { sky: 'bright', weather: 'Bright spells' },
  '/quote/generating': { sky: 'sunny', weather: 'Sunny intervals' },
  '/quote/review': { sky: 'sunny', weather: 'Sunny intervals', rainbow: 'forming' },
  '/buy/accept': { sky: 'sunny', weather: 'Sunny intervals', rainbow: 'forming' },
  '/buy/checkout': { sky: 'sunny', weather: 'Almost clear', rainbow: 'bright' },
  '/buy/confirmation': { sky: 'clear', weather: 'Today: clear skies', rainbow: 'full' },
};

/** Light text over dark skies, ink over bright ones. Both pass AA against their sky. */
const LIGHT_TEXT_SKIES: Sky[] = ['storm', 'rain', 'clear'];

type Weather = (typeof ROUTE_WEATHER)[string];

/**
 * The weather depends on the URL alone, never on the saved journey, so the server renders the
 * right sky for each step and there is no flash of another sky while the journey loads. A path
 * with no weather of its own (`/`, which only redirects) keeps the last sky shown, and on a first
 * load shows no sky at all rather than a storm.
 */
export function useRouteWeather(): Partial<Weather> {
  const pathname = usePathname();
  const known = ROUTE_WEATHER[pathname];
  const [last, setLast] = useState(known);
  if (known && known !== last) setLast(known);
  return known ?? last ?? {};
}

function lightText(sky: Sky | undefined) {
  return BRAND.weather && (sky === undefined || LIGHT_TEXT_SKIES.includes(sky));
}

export function SiteHeader({ sky, weather }: { sky?: Sky; weather?: string }) {
  // A soft shadow keeps light text legible where the sun's glow brightens the sky behind it.
  // The colour eases across as the sky behind it changes.
  return (
    <header
      className={`transition-colors duration-1000 ${lightText(sky) ? 'text-paper [text-shadow:0_1px_2px_rgb(14_34_53/0.6),0_1px_12px_rgb(14_34_53/0.5)]' : 'text-ink'}`}
    >
      <div className="mx-auto flex max-w-[78rem] flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 pt-5 pb-6 sm:px-8 sm:pt-8 sm:pb-10">
        <Link
          href="/"
          className="rounded-ui"
          aria-label={`${BRAND.name}, ${BRAND.tagline.toLowerCase()}. Go to your quote`}
        >
          <Logo />
        </Link>
        {weather && BRAND.weather && (
          <p className="label-caps text-[0.9rem] sm:text-base">
            <span className="sr-only">Forecast: </span>
            {weather}
          </p>
        )}
      </div>
    </header>
  );
}

/** Skip link, sky and header: rendered from the URL, outside the browser-only journey. */
export function RouteChrome() {
  const { sky, weather, rainbow } = useRouteWeather();
  return (
    <>
      <a
        href="#main"
        className="label-caps sr-only z-50 bg-paper px-4 py-3 text-ink focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to main content
      </a>
      <SkyBackdrop sky={sky} rainbow={rainbow} />
      <SiteHeader sky={sky} weather={weather} />
    </>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  // A new step has arrived: let the page show again after a start-over fade (see useStartOver).
  useEffect(() => {
    document.getElementById('main')?.removeAttribute('data-leaving');
  }, [pathname]);
  const { state } = useJourney();
  return (
    <ShellFrame name={state.answers.businessName.trim()}>
      {/* Keyed by step, so each step fades in as it arrives. */}
      <div key={pathname} className="page-enter">
        {children}
      </div>
    </ShellFrame>
  );
}

/** The page's main area and footer, shared by the real shell and the placeholder. */
function ShellFrame({ name, children }: { name?: string; children: React.ReactNode }) {
  const { sky } = useRouteWeather();
  return (
    <>
      <main id="main" className="mx-auto w-full max-w-[78rem] px-3 sm:px-8">
        {children}
      </main>
      <footer
        className={`no-print mx-auto max-w-[78rem] px-4 pt-5 pb-[max(7rem,calc(var(--demo-panel-h,0px)+2rem))] text-center sm:px-8 sm:pt-6 transition-colors duration-1000 ${lightText(sky) ? 'text-paper [text-shadow:0_1px_2px_rgb(14_34_53/0.6),0_1px_12px_rgb(14_34_53/0.5)]' : 'text-ink'}`}
      >
        <p className="label-caps mx-auto max-w-[42rem] text-[0.8rem] leading-relaxed opacity-90">
          {BRAND.name} · Insurance for independent businesses{name ? ` · Prepared for ${name}` : ''}
        </p>
      </footer>
    </>
  );
}

/**
 * What the server sends, and what shows until the saved journey has loaded in the browser: a
 * plain card in the same frame as every step, so the step replaces it without the page jumping.
 */
export function ShellPlaceholder() {
  return (
    <ShellFrame>
      <Paper className="mx-auto max-w-3xl px-5 py-7 sm:px-12 sm:py-10">
        <Masthead left="Bright Spell · Your forecast" />
        <p className="label-caps mt-6 text-ink-soft" role="status">
          Loading your forecast…
        </p>
        <div aria-hidden="true" className="mt-6 space-y-3">
          <div className="h-9 w-3/4 bg-haze" />
          <div className="h-9 w-1/2 bg-haze" />
          <div className="mt-8 h-14 w-full bg-haze" />
        </div>
        <noscript>
          <p className="mt-6 text-lg">This quote needs JavaScript turned on.</p>
        </noscript>
      </Paper>
    </ShellFrame>
  );
}
