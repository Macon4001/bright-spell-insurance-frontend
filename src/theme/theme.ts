export type ThemeName = 'brightSpell' | 'corgi';

/**
 * The one line that switches brand. Set NEXT_PUBLIC_THEME=corgi to use the Corgi kit.
 * Tokens for both live in src/theme/tokens.css.
 */
export const THEME: ThemeName = process.env.NEXT_PUBLIC_THEME === 'corgi' ? 'corgi' : 'brightSpell';

export const BRAND = {
  brightSpell: { name: 'Bright Spell', tagline: 'Insurance for independent businesses', weather: true },
  corgi: { name: 'Corgi', tagline: 'Insurance for small businesses', weather: false },
}[THEME];
