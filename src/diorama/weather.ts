/**
 * The pressure chart's weather for each step it appears on, and what it means for the customer's
 * shop. It follows the page's sky (see theme/route-weather.ts) step by step: a low and heavy
 * showers over the shop at the start, light rain clearing, then a high building through bright
 * spells and sunny intervals to clear skies once they've bought. The caption uses the same words
 * as the header's forecast. Plain data, so the panel's text renders on the server and the scene
 * (loaded later, in the browser) only has to draw it.
 *
 * Positions are on the sea tile, which runs from -5 to 5 on x and z. The chart is seen from the
 * front-right corner, so -z is further away (up the panel) and +x - z is to the right.
 */
import { ROUTE_WEATHER } from '@/theme/route-weather';

export type PressureKind = 'low' | 'high';

/** What a caption needs to know about the customer. */
export type OutlookContext = {
  /** "your shop", or "your business" for someone who works from home. */
  place: string;
  /** When cover starts: "today", or a date. */
  start: string;
};

export type ChartWeather = {
  kind: PressureKind;
  /** Millibars at the centre, as printed on the chart. */
  millibars: number;
  centre: { x: number; z: number };
  /** How far the isobar rings spread: wider for a settled high. */
  spread: number;
  /** 1: the front lies across the island. 0: it has gone. */
  front: number;
  /** 0 to 1: how hard it rains on the island. */
  rain: number;
  /** The header's forecast, for the caption: "Your outlook: bright spells." */
  outlook: string;
  /** One sentence on what this weather means for the customer's business. */
  meaning: (c: OutlookContext) => string;
  /** What the chart shows, for screen readers. */
  description: string;
};

/** The header's forecast for a step, as the caption's outlook: "Today: clear skies" → "clear skies". */
const forecast = (path: string) => ROUTE_WEATHER[path].weather.replace(/^Today: /, '').toLowerCase();

const low = (path: string, millibars: number, centre: { x: number; z: number }, front: number, rain: number) => ({
  kind: 'low' as const,
  millibars,
  centre,
  spread: 1 + (1 - front) * 0.15,
  front,
  rain,
  outlook: forecast(path),
});

const high = (path: string, millibars: number, centre: { x: number; z: number }, spread: number) => ({
  kind: 'high' as const,
  millibars,
  centre,
  spread,
  front: 0,
  rain: 0,
  outlook: forecast(path),
});

export const CHART_WEATHER: Record<string, ChartWeather> = {
  // Heavy showers: a low with its front and rain across the shop.
  '/quote/business': {
    ...low('/quote/business', 984, { x: 1.4, z: -3.2 }, 1, 0.8),
    meaning: ({ place }) => `${place} isn't covered yet.`,
    description: 'Low pressure, 984 millibars, by your shop, with a front and heavy rain crossing the island.',
  },
  // Light rain, clearing: the low pulls away and the rain eases.
  '/quote/cover': {
    ...low('/quote/cover', 994, { x: 2.6, z: -4.3 }, 0.4, 0.3),
    meaning: ({ place }) => `${place} isn't covered yet.`,
    description: 'The low, now 994 millibars, is leaving the chart. Light rain over your shop, easing off.',
  },
  // Bright spells: the low has gone and a high builds beside the island.
  '/quote/details': {
    ...high('/quote/details', 1010, { x: -3.1, z: -1.3 }, 1.05),
    meaning: ({ place }) => `A few more answers and you'll have a price for ${place}.`,
    description: 'High pressure, 1010 millibars, building beside the island. Dry, with bright spells over your shop.',
  },
  '/quote/summary': {
    ...high('/quote/summary', 1013, { x: -2.5, z: -1.2 }, 1.15),
    meaning: ({ place }) => `One step from a price for ${place}.`,
    description: 'High pressure, 1013 millibars, moving towards the island. Dry, with bright spells over your shop.',
  },
  // Sunny intervals: the high moves in over the island.
  '/quote/review': {
    ...high('/quote/review', 1018, { x: -1.6, z: -1 }, 1.3),
    meaning: ({ place, start }) => `Your price is in, so ${place} can be covered from ${start}.`,
    description: 'High pressure, 1018 millibars, moving over your shop. Sunny intervals.',
  },
  // Almost clear: the high settles.
  '/buy/checkout': {
    ...high('/buy/checkout', 1021, { x: -1, z: -0.85 }, 1.45),
    meaning: ({ place, start }) => `Pay, and ${place} is covered from ${start}.`,
    description: 'High pressure, 1021 millibars, settling over your shop. Almost clear.',
  },
  // Clear skies: centred just behind the shop, so the H sits clear of its sign.
  '/buy/confirmation': {
    ...high('/buy/confirmation', 1024, { x: -0.6, z: -0.7 }, 1.55),
    meaning: ({ place, start }) => `${capitalise(place)} is covered from ${start}.`,
    description: 'High pressure, 1024 millibars, centred over your shop. Clear skies.',
  },
};

/**
 * The review page while a correction is being repriced, or couldn't be: a dry low edges back
 * onto the chart (the sky stays sunny intervals), then drifts away again once the new price is in.
 */
export const REPRICING_WEATHER: ChartWeather = {
  ...low('/quote/review', 1004, { x: 2.9, z: -4.3 }, 0.3, 0),
  meaning: ({ place }) => `The price for ${place} needs updating.`,
  description: 'A low, 1004 millibars, edging back onto the chart while the price for your shop is updated. Dry.',
};

/** The question steps, in order: the weather clears across these, with the sky. */
export const QUESTION_STEP_PATHS = ['/quote/business', '/quote/cover', '/quote/details', '/quote/summary'];

export function chartWeatherFor(pathname: string, { priceReady = true } = {}): ChartWeather | undefined {
  if (pathname === '/quote/review' && !priceReady) return REPRICING_WEATHER;
  return CHART_WEATHER[pathname];
}

/** "Your outlook: heavy showers. Your shop isn't covered yet." */
export function outlookCaption(w: ChartWeather, c: OutlookContext) {
  return { outlook: `Your outlook: ${w.outlook}.`, meaning: capitalise(w.meaning(c)) };
}

/** Who the island's shop belongs to, and what to call it in a caption. */
export function placeFor(premises: string) {
  return premises === 'home' ? 'your business' : 'your shop';
}

/** The pressure printed on each isobar ring, outwards from the centre, 4 millibars apart. */
export function isobarValues(w: Pick<ChartWeather, 'kind' | 'millibars'>, rings = 3): number[] {
  const step = w.kind === 'low' ? 4 : -4;
  return Array.from({ length: rings }, (_, i) => w.millibars + step * (i + 1));
}

function capitalise(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
