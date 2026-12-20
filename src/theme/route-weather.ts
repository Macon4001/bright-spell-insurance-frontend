/**
 * The weather for each step of the journey: one table, read by the page's sky, the header's
 * forecast and the pressure chart's diorama, so all three always agree. The sky clears as the
 * quote does.
 */
export type Sky = 'storm' | 'rain' | 'clearing' | 'bright' | 'sunny' | 'clear';
export type RainbowLevel = 'none' | 'forming' | 'bright' | 'full';

export type RouteWeather = { sky: Sky; weather: string; rainbow?: RainbowLevel };

export const ROUTE_WEATHER: Record<string, RouteWeather> = {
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
