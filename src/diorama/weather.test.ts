import { describe, expect, it } from 'vitest';
import { CHART_WEATHER, chartWeatherFor, isobarValues } from './weather';

describe('pressure chart weather', () => {
  it('charts the four steps with a forecast sidebar, and nothing else', () => {
    expect(Object.keys(CHART_WEATHER)).toEqual(['/quote/business', '/quote/cover', '/quote/details', '/quote/summary']);
    expect(chartWeatherFor('/quote/activity')).toBeUndefined();
    expect(chartWeatherFor('/quote/review')).toBeUndefined();
  });

  it('clears step by step: the low leaves, the rain stops, and a high settles in', () => {
    const steps = Object.values(CHART_WEATHER);
    expect(steps.map((w) => w.kind)).toEqual(['low', 'low', 'high', 'high']);
    const rain = steps.map((w) => w.rain);
    const front = steps.map((w) => w.front);
    expect(rain).toEqual([...rain].sort((a, b) => b - a));
    expect(front).toEqual([...front].sort((a, b) => b - a));
    expect(steps.at(-1)).toMatchObject({ rain: 0, front: 0, outlook: 'Settled and clear' });
  });

  it('labels isobars rising away from a low and falling away from a high', () => {
    expect(isobarValues({ kind: 'low', millibars: 984 })).toEqual([988, 992, 996]);
    expect(isobarValues({ kind: 'high', millibars: 1016 })).toEqual([1012, 1008, 1004]);
  });
});
