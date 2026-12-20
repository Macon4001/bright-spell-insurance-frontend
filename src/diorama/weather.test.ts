import { describe, expect, it } from 'vitest';
import { ROUTE_WEATHER } from '@/theme/route-weather';
import {
  CHART_WEATHER,
  QUESTION_STEP_PATHS,
  REPRICING_WEATHER,
  chartWeatherFor,
  isobarValues,
  outlookCaption,
  placeFor,
} from './weather';

const shop = { place: 'your shop', start: 'today' };
const caption = (path: string, priceReady = true) => {
  const c = outlookCaption(chartWeatherFor(path, { priceReady })!, shop);
  return `${c.outlook} ${c.meaning}`;
};

describe('pressure chart weather', () => {
  it('charts the question steps, the review, checkout and confirmation, and nothing else', () => {
    expect(Object.keys(CHART_WEATHER)).toEqual([
      ...QUESTION_STEP_PATHS,
      '/quote/review',
      '/buy/checkout',
      '/buy/confirmation',
    ]);
    expect(chartWeatherFor('/quote/activity')).toBeUndefined();
    expect(chartWeatherFor('/quote/generating')).toBeUndefined();
    expect(chartWeatherFor('/buy/accept')).toBeUndefined();
  });

  it('matches the page sky on every step: rain only under a rainy sky, a high once it brightens', () => {
    for (const [path, w] of Object.entries(CHART_WEATHER)) {
      const { sky, weather } = ROUTE_WEATHER[path];
      const wet = sky === 'storm' || sky === 'rain' || sky === 'clearing';
      expect(w.rain > 0, path).toBe(wet);
      expect(w.kind, path).toBe(wet ? 'low' : 'high');
      expect(w.outlook, path).toBe(weather.replace(/^Today: /, '').toLowerCase());
    }
  });

  it('clears step by step through the questions, with the sky', () => {
    const steps = QUESTION_STEP_PATHS.map((path) => CHART_WEATHER[path]);
    expect(steps.map((w) => w.kind)).toEqual(['low', 'low', 'high', 'high']);
    const rain = steps.map((w) => w.rain);
    expect(rain).toEqual([...rain].sort((a, b) => b - a));
    expect(caption('/quote/business')).toBe("Your outlook: heavy showers. Your shop isn't covered yet.");
    expect(caption('/quote/summary')).toBe('Your outlook: bright spells. One step from a price for your shop.');
  });

  it('brings a dry low back while a correction is repriced, under the same sunny sky', () => {
    expect(chartWeatherFor('/quote/review', { priceReady: false })).toBe(REPRICING_WEATHER);
    expect(REPRICING_WEATHER).toMatchObject({ kind: 'low', rain: 0, outlook: 'sunny intervals' });
    expect(caption('/quote/review', false)).toBe(
      'Your outlook: sunny intervals. The price for your shop needs updating.',
    );
  });

  it('settles at checkout and clears once they have bought', () => {
    expect(caption('/buy/checkout')).toBe('Your outlook: almost clear. Pay, and your shop is covered from today.');
    expect(caption('/buy/confirmation')).toBe('Your outlook: clear skies. Your shop is covered from today.');
  });

  it('calls a home business "your business", not "your shop"', () => {
    expect(placeFor('leased-shop')).toBe('your shop');
    expect(placeFor('home')).toBe('your business');
  });

  it('labels isobars rising away from a low and falling away from a high', () => {
    expect(isobarValues({ kind: 'low', millibars: 984 })).toEqual([988, 992, 996]);
    expect(isobarValues({ kind: 'high', millibars: 1016 })).toEqual([1012, 1008, 1004]);
  });
});
