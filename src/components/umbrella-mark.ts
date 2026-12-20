/* ---------------------------------------------------------------------------
 * The sun umbrella, on a 48 grid: the canopy is a rising sun, the ribs are its
 * rays, and a dashed halo is its glow. One source for the header logo and the
 * favicons (`npm run icons:render`), so they always match.
 *
 * Built from the brand board: four even panels, so the three ribs land exactly
 * on the points of the scalloped hem, and one line weight throughout.
 *
 * No imports and no TypeScript-only syntax: the render script runs this file
 * with Node's type stripping.
 * ------------------------------------------------------------------------- */

const CX = 24;
const HEM = 26; // the canopy's hem line
const R = 15; // canopy radius
const TOP = HEM - R;
const PANEL = (2 * R) / 4;
const SCALLOP = 3.4; // how far each panel's hem lifts between ribs

/** Rib tips along the hem, left to right: the canopy's edges and the three ribs between. */
const TIPS = [0, 1, 2, 3, 4].map((i) => CX - R + i * PANEL);

/** A dome over four scalloped panels. */
export const CANOPY =
  `M${TIPS[0]} ${HEM}A${R} ${R} 0 0 1 ${TIPS[4]} ${HEM}` +
  [3, 2, 1, 0].map((i) => `Q${TIPS[i] + PANEL / 2} ${HEM - SCALLOP} ${TIPS[i]} ${HEM}`).join('') +
  'Z';

/** The centre rib, and two that follow the dome out to their tips. */
export const RIBS =
  `M${CX} ${TOP}V${HEM}` +
  `M${CX} ${TOP}C${CX - 6} ${TOP + 1.2} ${TIPS[1] - 0.6} ${TOP + 7} ${TIPS[1]} ${HEM}` +
  `M${CX} ${TOP}C${CX + 6} ${TOP + 1.2} ${TIPS[3] + 0.6} ${TOP + 7} ${TIPS[3]} ${HEM}`;

/** The tip above the canopy, and the shaft down to a hooked handle. */
export const FINIAL = `M${CX} ${TOP}V${TOP - 2.2}`;
export const HANDLE = `M${CX} ${HEM}V${HEM + 11.5}a3 3 0 0 1-6 0`;

/** The halo: a dashed arc around the canopy. Ten dashes, with a gap at the top for the tip. */
const HALO_R = 19.2;
export const HALO = `M${CX - HALO_R} ${HEM}A${HALO_R} ${HALO_R} 0 0 1 ${CX + HALO_R} ${HEM}`;
export const HALO_DASHES = { pathLength: 100, dasharray: '1.7 9.2' };

export const LINE = 2.2;

export type MarkColours = { line: string; fill: string; rib: string; halo: string; background?: string };

/** Colours on a light ground and on ink, from the brand board. */
export const ON_LIGHT: MarkColours = { line: '#0e2235', fill: '#e8b23a', rib: 'rgb(14 34 53 / 0.55)', halo: '#e8b23a' };
export const ON_INK: MarkColours = {
  line: '#ffffff',
  fill: '#e8b23a',
  rib: 'rgb(255 255 255 / 0.8)',
  halo: '#e8b23a',
  background: '#0e2235',
};

/** The full mark's box, and a tighter one for the small mark (no halo, no ribs). */
export const FULL_BOX = '0 0 48 48';
export const SMALL_BOX = '7 7.5 34 34';

/**
 * The mark as a standalone SVG document. `detail` adds the halo and ribs, which the brand board
 * drops below 24px. `darkScheme` switches to light lines when the browser chrome is dark.
 */
export function markSvg(opts: {
  colours: MarkColours;
  detail: boolean;
  size?: number;
  line?: number;
  /** Fraction of the box left as margin around an icon with a background. */
  pad?: number;
  darkScheme?: MarkColours;
}) {
  const { colours: c, detail, size, line = LINE, pad = 0, darkScheme } = opts;
  const [x, y, w, h] = (detail ? FULL_BOX : SMALL_BOX).split(' ').map(Number);
  const m = w * pad;
  const box = `${x - m} ${y - m} ${w + 2 * m} ${h + 2 * m}`;
  const sizeAttrs = size ? ` width="${size}" height="${size}"` : '';
  const style = darkScheme
    ? `<style>@media (prefers-color-scheme: dark){.l{stroke:${darkScheme.line}}.r{stroke:${darkScheme.rib}}}</style>`
    : '';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}"${sizeAttrs}>` +
    style +
    (c.background
      ? `<rect x="${x - m}" y="${y - m}" width="${w + 2 * m}" height="${h + 2 * m}" fill="${c.background}"/>`
      : '') +
    (detail
      ? `<path d="${HALO}" fill="none" stroke="${c.halo}" stroke-width="${line}" stroke-linecap="round" pathLength="${HALO_DASHES.pathLength}" stroke-dasharray="${HALO_DASHES.dasharray}"/>`
      : '') +
    `<path class="l" d="${CANOPY}" fill="${c.fill}" stroke="${c.line}" stroke-width="${line}" stroke-linejoin="round"/>` +
    (detail
      ? `<path class="r" d="${RIBS}" fill="none" stroke="${c.rib}" stroke-width="${line * 0.68}" stroke-linecap="round"/>`
      : '') +
    `<path class="l" d="${FINIAL}${HANDLE}" fill="none" stroke="${c.line}" stroke-width="${line}" stroke-linecap="round"/>` +
    `</svg>`
  );
}
