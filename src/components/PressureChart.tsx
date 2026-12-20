'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { chartWeatherFor } from '@/diorama/weather';
import { BRAND } from '@/theme/theme';

/** The sidebar sits beside the form from this width; below it the chart isn't shown or loaded. */
const WIDE = '(min-width: 1024px)';

/**
 * "Pressure chart · Noon today": a small 3D diorama of an island under the weather, under the
 * forecast box on the question steps. Its weather follows the quote, from a low with rain to a
 * settled high. The panel and its text render on the server; three.js loads only on wide screens,
 * after the page is ready. Still under reduced motion, paused off screen and in a hidden tab.
 */
export function PressureChart() {
  const pathname = usePathname();
  const weather = chartWeatherFor(pathname);
  const stage = useRef<HTMLDivElement>(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    const el = stage.current;
    if (!el || !weather || !BRAND.weather) return;
    const wide = window.matchMedia(WIDE);
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    let cleanup: (() => void) | undefined;
    let cancelled = false;

    const mount = async () => {
      if (!wide.matches || cleanup || cancelled) return;
      let chart: import('@/diorama/scene').ChartScene;
      try {
        const { getChartScene } = await import('@/diorama/scene');
        chart = getChartScene();
      } catch {
        if (!cancelled) setUnavailable(true); // No WebGL: the panel keeps its words.
        return;
      }
      if (cancelled) return;
      el.append(chart.root);
      chart.setWeather(weather, { instant: still.matches });

      let onScreen = true;
      const update = () => chart.setRunning(onScreen && !document.hidden && !still.matches);
      const size = () => chart.setSize(el.clientWidth, el.clientHeight);
      const resize = new ResizeObserver(size);
      resize.observe(el);
      size();
      const view = new IntersectionObserver(([entry]) => {
        onScreen = entry.isIntersecting;
        update();
      });
      view.observe(el);
      document.addEventListener('visibilitychange', update);
      still.addEventListener('change', update);
      update();

      cleanup = () => {
        chart.setRunning(false);
        resize.disconnect();
        view.disconnect();
        document.removeEventListener('visibilitychange', update);
        still.removeEventListener('change', update);
        chart.root.remove();
      };
    };

    void mount();
    wide.addEventListener('change', mount);
    return () => {
      cancelled = true;
      wide.removeEventListener('change', mount);
      cleanup?.();
    };
  }, [weather]);

  if (!weather || !BRAND.weather) return null;

  return (
    <figure
      aria-labelledby="pressure-chart-title"
      aria-describedby="pressure-chart-description"
      className="mt-6 hidden border border-[#2a4a7c] bg-[#0a1330] text-[#9cc6ea] lg:block"
    >
      <div className="flex items-baseline justify-between gap-3 border-b border-[#2a4a7c] px-4 py-2.5">
        <h2 id="pressure-chart-title" className="label-caps text-[0.8rem] !font-semibold">
          Pressure chart
        </h2>
        <span className="label-caps text-[0.8rem]">Noon today</span>
      </div>
      <div
        ref={stage}
        className="relative h-[17.5rem] overflow-hidden"
        data-chart-state={unavailable ? 'unavailable' : undefined}
      >
        <p id="pressure-chart-description" className="sr-only">
          {weather.description}
        </p>
      </div>
      <figcaption className="label-caps border-t border-[#2a4a7c] px-4 py-2.5 text-[0.85rem] !font-semibold text-paper">
        {weather.outlook}
      </figcaption>
    </figure>
  );
}
