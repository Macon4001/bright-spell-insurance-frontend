/**
 * The pressure chart's weather for each question step: a low moves away from the island and a
 * high settles over it as the quote takes shape. Plain data, so the panel's text renders on the
 * server and the scene (loaded later, in the browser) only has to draw it.
 *
 * Positions are on the sea tile, which runs from -5 to 5 on x and z. The chart is seen from the
 * front-right corner, so -z is further away (up the panel) and +x - z is to the right.
 */
export type PressureKind = 'low' | 'high';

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
  /** The panel's outlook line, as in the designs. */
  outlook: string;
  /** What the chart shows, for screen readers. */
  description: string;
};

export const CHART_WEATHER: Record<string, ChartWeather> = {
  '/quote/business': {
    kind: 'low',
    millibars: 984,
    centre: { x: 1.4, z: -3.2 },
    spread: 1,
    front: 1,
    rain: 0.8,
    outlook: 'Low moving away',
    description: 'Low pressure, 984 millibars, just past the island, with a front and rain still crossing it.',
  },
  '/quote/cover': {
    kind: 'low',
    millibars: 996,
    centre: { x: 2.6, z: -4.4 },
    spread: 1.15,
    front: 0.35,
    rain: 0.25,
    outlook: 'Pressure rising',
    description: 'The low, now 996 millibars, is leaving the chart. The rain is easing off the island.',
  },
  '/quote/details': {
    kind: 'high',
    millibars: 1012,
    centre: { x: -3.1, z: -1.2 },
    spread: 1.1,
    front: 0,
    rain: 0,
    outlook: 'High building',
    description: 'High pressure, 1012 millibars, building beside the island. Dry and brightening.',
  },
  '/quote/summary': {
    kind: 'high',
    millibars: 1016,
    centre: { x: -0.7, z: -0.6 },
    spread: 1.35,
    front: 0,
    rain: 0,
    outlook: 'Settled and clear',
    description: 'High pressure, 1016 millibars, settled over the island. Clear skies.',
  },
};

export function chartWeatherFor(pathname: string): ChartWeather | undefined {
  return CHART_WEATHER[pathname];
}

/** The pressure printed on each isobar ring, outwards from the centre, 4 millibars apart. */
export function isobarValues(w: Pick<ChartWeather, 'kind' | 'millibars'>, rings = 3): number[] {
  const step = w.kind === 'low' ? 4 : -4;
  return Array.from({ length: rings }, (_, i) => w.millibars + step * (i + 1));
}
