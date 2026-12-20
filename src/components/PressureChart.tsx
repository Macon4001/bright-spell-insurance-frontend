'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { ChartScene } from '@/diorama/scene';
import { chartWeatherFor, outlookCaption, placeFor } from '@/diorama/weather';
import { TODAY } from '@/data/fixtures';
import { useJourney } from '@/journey/JourneyProvider';
import { validateSection } from '@/journey/schemas';
import { coverDates } from '@/journey/selectors';
import { formatDate } from '@/lib/format';
import { BRAND } from '@/theme/theme';
import { cx } from './ui';

/** The sidebar sits beside the form from this width; below it the chart isn't shown or loaded. */
const WIDE = '(min-width: 1024px)';

/**
 * "Pressure chart · Noon today": a small 3D diorama of the customer's shop on an island under the
 * weather, with a caption that says what the weather means for them. It sits in the sidebar on
 * the question steps, the review and checkout, and a little larger on the confirmation page. The
 * weather follows the journey: unsettled before the price, a low drifting away once it's in, clear
 * once they've bought. Desktop only: on mobile it would push the form down.
 *
 * The panel and its text render on the server; three.js loads only on wide screens, after the
 * page is ready. Still under reduced motion, paused off screen and in a hidden tab.
 */
export function PressureChart({ size = 'regular', className }: { size?: 'regular' | 'large'; className?: string }) {
  const pathname = usePathname();
  const { state } = useJourney();
  const weather = chartWeatherFor(pathname, { priceReady: !state.quote || state.quote.status === 'ready' });
  const { answers } = state;
  const place = placeFor(answers.premises);
  const start = coverDates(answers).start;
  const caption = weather && outlookCaption(weather, { place, start: start === TODAY ? 'today' : formatDate(start) });
  // The name on the shop's sign: theirs once it's a valid answer, as they type it.
  const named = answers.businessName.trim() && !validateSection('business', answers).businessName;
  const shopName = named ? answers.businessName.trim() : place === 'your shop' ? 'Your shop' : 'Your business';

  const stage = useRef<HTMLDivElement>(null);
  const chart = useRef<ChartScene | null>(null);
  const latest = useRef({ weather, shopName });
  const [unavailable, setUnavailable] = useState(false);
  const shown = !!weather && BRAND.weather;

  useEffect(() => {
    latest.current = { weather, shopName };
  });

  useEffect(() => {
    const el = stage.current;
    if (!el || !shown) return;
    const wide = window.matchMedia(WIDE);
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    let cleanup: (() => void) | undefined;
    let cancelled = false;

    const mount = async () => {
      if (!wide.matches || cleanup || cancelled) return;
      let scene: ChartScene;
      try {
        const { getChartScene } = await import('@/diorama/scene');
        scene = getChartScene();
      } catch {
        if (!cancelled) setUnavailable(true); // No WebGL: the panel keeps its words.
        return;
      }
      if (cancelled) return;
      el.append(scene.root);
      scene.setShop(latest.current.shopName);
      if (latest.current.weather) scene.setWeather(latest.current.weather, { instant: still.matches });
      chart.current = scene;

      let onScreen = true;
      const update = () => scene.setRunning(onScreen && !document.hidden && !still.matches);
      const resize = () => scene.setSize(el.clientWidth, el.clientHeight);
      const resizer = new ResizeObserver(resize);
      resizer.observe(el);
      resize();
      const view = new IntersectionObserver(([entry]) => {
        onScreen = entry.isIntersecting;
        update();
      });
      view.observe(el);
      document.addEventListener('visibilitychange', update);
      still.addEventListener('change', update);
      update();

      cleanup = () => {
        chart.current = null;
        scene.setRunning(false);
        resizer.disconnect();
        view.disconnect();
        document.removeEventListener('visibilitychange', update);
        still.removeEventListener('change', update);
        scene.root.remove();
      };
    };

    void mount();
    wide.addEventListener('change', mount);
    return () => {
      cancelled = true;
      wide.removeEventListener('change', mount);
      cleanup?.();
    };
  }, [shown]);

  // On the review page the weather changes in place: the low swings back while a correction is
  // repriced, then drifts away again.
  useEffect(() => {
    if (weather)
      chart.current?.setWeather(weather, { instant: window.matchMedia('(prefers-reduced-motion: reduce)').matches });
  }, [weather]);

  useEffect(() => {
    chart.current?.setShop(shopName);
  }, [shopName]);

  if (!shown || !weather || !caption) return null;

  return (
    <figure
      aria-labelledby="pressure-chart-title"
      aria-describedby="pressure-chart-description"
      className={cx(
        'hidden rounded-ui bg-paper text-ink-soft shadow-paper lg:block',
        size === 'regular' && 'mt-6',
        className,
      )}
    >
      <div className="flex items-baseline justify-between gap-3 mx-4 border-b border-rule px-0 py-2">
        <h2 id="pressure-chart-title" className="label-caps text-[0.75rem] !font-semibold">
          Pressure chart
        </h2>
        <span className="label-caps text-[0.75rem]">Noon today</span>
      </div>
      <div
        ref={stage}
        className={cx('relative overflow-hidden', size === 'large' ? 'h-[20rem]' : 'h-[14.5rem]')}
        data-chart-state={unavailable ? 'unavailable' : undefined}
      >
        <p id="pressure-chart-description" className="sr-only">
          {weather.description}
        </p>
      </div>
      <figcaption className="mx-4 border-t border-rule py-3">
        <span className="label-caps block text-[0.8rem] !font-semibold text-ink-soft">{caption.outlook}</span>
        <span className="mt-1 block text-[1.05rem] leading-snug text-ink">{caption.meaning}</span>
      </figcaption>
    </figure>
  );
}
