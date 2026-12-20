/* ---------------------------------------------------------------------------
 * The sky's artwork, as SVG, from fixed seeds: the same every time, so it looks
 * hand-made rather than tiled.
 *
 * Anything soft (clouds, sun rays, rainbows, the lightning bolt) is rendered once
 * to an image in public/sky by `npm run sky:render`, blur and all, so the page
 * never runs a live blur or filter: it only moves and fades finished pictures.
 * The rain tiles have no blur and are used directly as SVG.
 *
 * No imports and no TypeScript-only syntax: the render script runs this file
 * with Node's type stripping.
 * ------------------------------------------------------------------------- */

export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Size = { w: number; h: number };
const sized = (size?: Size) => (size ? ` width="${size.w}" height="${size.h}"` : '');

/* ---------------- Rain: three depths ---------------- */

export type RainDepth = {
  name: 'far' | 'mid' | 'near';
  /** Tile sizes are deliberately unrelated numbers so the three grids never line up. */
  tileW: number;
  tileH: number;
  drops: number;
  length: [number, number];
  width: [number, number];
  alpha: [number, number];
  /** Seconds to fall one tile height. Nearer rain falls faster (parallax). */
  duration: number;
  seed: number;
};

export const DEPTHS: RainDepth[] = [
  {
    name: 'far',
    tileW: 173,
    tileH: 331,
    drops: 30,
    length: [9, 16],
    width: [0.8, 1.1],
    alpha: [0.14, 0.3],
    duration: 0.95,
    seed: 11,
  },
  {
    name: 'mid',
    tileW: 241,
    tileH: 467,
    drops: 17,
    length: [18, 32],
    width: [1.1, 1.5],
    alpha: [0.24, 0.42],
    duration: 0.62,
    seed: 23,
  },
  {
    name: 'near',
    tileW: 317,
    tileH: 709,
    drops: 7,
    length: [48, 84],
    width: [1.6, 2.3],
    alpha: [0.3, 0.52],
    duration: 0.43,
    seed: 37,
  },
];

/** One tile of streaks. Drops that cross the bottom edge are repeated at the top, so the loop is seamless. */
export function rainTileSvg(d: RainDepth) {
  const rand = seeded(d.seed);
  const between = ([lo, hi]: [number, number]) => lo + rand() * (hi - lo);
  let rects = '';
  for (let i = 0; i < d.drops; i++) {
    const x = (rand() * d.tileW).toFixed(1);
    const y = rand() * d.tileH;
    const len = between(d.length);
    const w = between(d.width).toFixed(2);
    const a = between(d.alpha).toFixed(2);
    for (const yy of y + len > d.tileH ? [y, y - d.tileH] : [y]) {
      rects += `<rect x="${x}" y="${yy.toFixed(1)}" width="${w}" height="${len.toFixed(1)}" rx="${w}" fill="url(#g)" opacity="${a}"/>`;
    }
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${d.tileW}" height="${d.tileH}">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/>` +
    `</linearGradient></defs>${rects}</svg>`
  );
}

/* ---------------- Clouds: banks that part as the quote clears ----------------
 * Each bank is a cluster of seeded ellipses, roughened into billows with fractal noise and
 * softened with blur. The art is wider than the screen (viewBox -960 to 2560 for a 1600-wide
 * sky) so clouds near the edge are never cut off when a bank slides aside; shown with
 * object-fit: cover, the clouds keep the scale and place they have in a 1600 x 1000 sky. */

export type CloudBank = {
  name: 'left' | 'right' | 'mid' | 'low';
  region: [number, number, number, number]; // x0, y0, x1, y1 in a 1600 x 1000 sky
  puffs: number;
  rx: [number, number];
  ry: [number, number];
  seed: number;
};

export const BANKS: CloudBank[] = [
  { name: 'left', region: [-100, -120, 900, 430], puffs: 10, rx: [150, 330], ry: [80, 170], seed: 3 },
  { name: 'right', region: [700, -120, 1700, 400], puffs: 10, rx: [150, 330], ry: [80, 170], seed: 5 },
  { name: 'mid', region: [100, 280, 1500, 700], puffs: 9, rx: [160, 340], ry: [70, 140], seed: 8 },
  { name: 'low', region: [-150, 760, 1150, 1080], puffs: 8, rx: [160, 320], ry: [70, 150], seed: 13 },
];

/** The cloud art's aspect ratio (3520 x 1000). */
export const CLOUD_ASPECT = 3.52;

function puffs(b: CloudBank) {
  const rand = seeded(b.seed);
  const [x0, y0, x1, y1] = b.region;
  return Array.from({ length: b.puffs }, () => ({
    cx: x0 + rand() * (x1 - x0),
    cy: y0 + rand() * (y1 - y0),
    rx: b.rx[0] + rand() * (b.rx[1] - b.rx[0]),
    ry: b.ry[0] + rand() * (b.ry[1] - b.ry[0]),
  }));
}

export function cloudSvg(b: CloudBank, size?: Size) {
  const ellipses = puffs(b)
    .map(
      (e) =>
        `<ellipse cx="${e.cx.toFixed(0)}" cy="${e.cy.toFixed(0)}" rx="${e.rx.toFixed(0)}" ry="${e.ry.toFixed(0)}" fill="url(#s)"/>`,
    )
    .join('');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-960 0 3520 1000" preserveAspectRatio="none"${sized(size)}>` +
    `<defs>` +
    `<filter id="b" x="-30%" y="-30%" width="160%" height="160%">` +
    `<feTurbulence type="fractalNoise" baseFrequency="0.0055 0.011" numOctaves="4" seed="${b.seed}" result="n"/>` +
    `<feDisplacementMap in="SourceGraphic" in2="n" scale="150" xChannelSelector="R" yChannelSelector="G" result="d"/>` +
    `<feGaussianBlur in="d" stdDeviation="12"/>` +
    `</filter>` +
    // Lit from above: bright tops, shaded undersides.
    `<linearGradient id="s" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0" stop-color="#fbfcfe"/><stop offset="0.55" stop-color="#dde4ec"/><stop offset="1" stop-color="#a9b5c4"/>` +
    `</linearGradient>` +
    `</defs>` +
    `<g filter="url(#b)">${ellipses}</g>` +
    `</svg>`
  );
}

/** How the storm darkens the clouds. Baked into a second copy of each bank, which cross-fades in. */
export const CLOUD_STORM_TONE = 'brightness(0.4) saturate(0.7) contrast(1.15)';

/* ---------------- Sun rays ----------------
 * Shafts of light fanning out from the sun in three layers: broad and very soft, medium, and
 * fine streaks. Half run out sideways, close to horizontal, across the sky either side of the
 * page, where they are seen most; the rest fall diagonally to either side. */

/** Angle bands in degrees, clockwise from pointing right: right, left, down-right, down-left. */
const FAN: [number, number][] = [
  [-10, 20],
  [160, 190],
  [25, 75],
  [105, 155],
];

function shafts(
  seed: number,
  count: number,
  spread: [number, number],
  reach: [number, number],
  alpha: [number, number],
) {
  const rand = seeded(seed);
  return Array.from({ length: count }, (_, i) => {
    const [from, to] = FAN[i % FAN.length];
    const angle = ((from + rand() * (to - from)) * Math.PI) / 180;
    const half = (spread[0] + rand() * (spread[1] - spread[0])) / 2;
    const length = reach[0] + rand() * (reach[1] - reach[0]);
    const r0 = 30;
    const pt = (t: number, r: number) => `${(Math.cos(t) * r).toFixed(1)},${(Math.sin(t) * r).toFixed(1)}`;
    // A blunt end, wider at the far end like light through a gap, fading out in the gradient.
    return {
      points: `${pt(angle - half * 0.35, r0)} ${pt(angle - half, length)} ${pt(angle + half, length)} ${pt(angle + half * 0.35, r0)}`,
      a: alpha[0] + rand() * (alpha[1] - alpha[0]),
    };
  });
}

export type RayLayer = 'broad' | 'mid' | 'fine';

// Each layer's gradient reaches nothing at its longest shaft, so no shaft has a visible end.
const RAY_LAYERS: Record<RayLayer, { blur: number; reach: number; shafts: ReturnType<typeof shafts> }> = {
  broad: { blur: 34, reach: 1550, shafts: shafts(41, 10, [0.1, 0.22], [1000, 1550], [0.45, 0.8]) },
  mid: { blur: 12, reach: 1300, shafts: shafts(59, 12, [0.03, 0.07], [800, 1300], [0.3, 0.6]) },
  fine: { blur: 2.5, reach: 760, shafts: shafts(73, 8, [0.006, 0.014], [480, 760], [0.3, 0.55]) },
};

/** A ray layer, centred on the sun, in a 3200 x 3200 box. */
export function raysSvg(layer: RayLayer, size?: Size) {
  const { blur, reach, shafts: set } = RAY_LAYERS[layer];
  const polys = set.map((r) => `<polygon points="${r.points}" fill="url(#f)" opacity="${r.a.toFixed(2)}"/>`).join('');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1600 -1600 3200 3200"${sized(size)}>` +
    `<defs>` +
    `<radialGradient id="f" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="${reach}">` +
    `<stop offset="0" stop-color="#fffdf4" stop-opacity="0.85"/>` +
    `<stop offset="0.1" stop-color="#fffaec" stop-opacity="0.55"/>` +
    `<stop offset="0.35" stop-color="#fff" stop-opacity="0.22"/>` +
    `<stop offset="0.7" stop-color="#fff" stop-opacity="0.06"/>` +
    `<stop offset="1" stop-color="#fff" stop-opacity="0"/>` +
    `</radialGradient>` +
    `<filter id="b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${blur}"/></filter>` +
    `</defs>` +
    `<g filter="url(#b)">${polys}</g>` +
    `</svg>`
  );
}

/* ---------------- Rainbow ----------------
 * A double rainbow: a smaller, stronger primary bow and a fainter, larger secondary bow above it
 * with its colours reversed, as in a real one. */

const BOW = ['#e2463c', '#f2873a', '#f6d34a', '#5fbf6a', '#4a8fe0', '#5a5fd0', '#9a5ad6'];
const BOWS = { primary: { radius: 400, band: 12 }, secondary: { radius: 500, band: 10 } };

/** An arc centred on 0,0 from low on the left, over the top, to low on the right: 25° past
 * horizontal at each end, so the legs reach down before they fade. */
function arc(r: number) {
  const x = (r * Math.cos((25 * Math.PI) / 180)).toFixed(1);
  const y = (r * Math.sin((25 * Math.PI) / 180)).toFixed(1);
  return `M -${x} ${y} A ${r} ${r} 0 1 1 ${x} ${y}`;
}

export function bowSvg(bow: 'primary' | 'secondary', size?: Size) {
  const { radius, band } = BOWS[bow];
  const bands = BOW.map((c, i) => {
    const r = bow === 'primary' ? radius + (BOW.length - 1 - i) * band : radius + i * band;
    return `<path d="${arc(r)}" stroke="${c}" stroke-width="${band + 1}"/>`;
  }).join('');
  // The sky inside a rainbow is a touch brighter than outside it.
  const innerLight = bow === 'primary' ? `<circle r="${radius - 10}" fill="#fff" opacity="0.3" filter="url(#h)"/>` : '';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-560 -560 1120 1120"${sized(size)}>` +
    `<defs>` +
    `<filter id="b" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="7"/></filter>` +
    `<filter id="h" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="30"/></filter>` +
    `</defs>` +
    innerLight +
    `<g filter="url(#b)" fill="none">${bands}</g>` +
    `</svg>`
  );
}

/* ---------------- Lightning ----------------
 * One jagged bolt with a few forking branches, and its glow baked in. */

function boltPaths(seed: number, height: number, startX: number) {
  const rand = seeded(seed);
  const trunk: [number, number][] = [[startX, 0]];
  let x = startX;
  let y = 0;
  while (y < height) {
    y += 14 + rand() * 26;
    x += (rand() - 0.5) * 34;
    trunk.push([x, Math.min(y, height)]);
  }
  const toPath = (pts: [number, number][]) =>
    pts.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`).join(' ');
  const branches: string[] = [];
  for (let f = 0; f < 3; f++) {
    const from = trunk[Math.floor(trunk.length * (0.2 + 0.22 * f + rand() * 0.1))];
    const dir = rand() < 0.5 ? -1 : 1;
    const pts: [number, number][] = [from];
    let [bx, by] = from;
    const steps = 3 + Math.floor(rand() * 4);
    for (let s = 0; s < steps; s++) {
      bx += dir * (8 + rand() * 18);
      by += 10 + rand() * 20;
      pts.push([bx, by]);
    }
    branches.push(toPath(pts));
  }
  return { trunk: toPath(trunk), branches };
}

/** The bolt's art box (it has room around the bolt for the glow). */
export const BOLT_BOX = { w: 240, h: 600 };

export function boltSvg(size?: Size) {
  const { trunk, branches } = boltPaths(7, 520, 120);
  const branchPaths = branches.map((d) => `<path d="${d}"/>`).join('');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -30 ${BOLT_BOX.w} ${BOLT_BOX.h}"${sized(size)} fill="none" stroke-linecap="round" stroke-linejoin="round">` +
    `<defs>` +
    `<filter id="wide" x="-100%" y="-20%" width="300%" height="140%"><feGaussianBlur stdDeviation="12"/></filter>` +
    `<filter id="near" x="-100%" y="-20%" width="300%" height="140%"><feGaussianBlur stdDeviation="3"/></filter>` +
    `</defs>` +
    // A wide cool glow, a tighter glow, then the crisp core and thinner branches.
    `<g filter="url(#wide)" stroke="rgb(150 180 255)" stroke-opacity="0.55" stroke-width="10"><path d="${trunk}"/>${branchPaths}</g>` +
    `<g filter="url(#near)" stroke="rgb(205 222 255)" stroke-opacity="0.95" stroke-width="5"><path d="${trunk}"/>${branchPaths}</g>` +
    `<g stroke="#f4f8ff" stroke-width="1.4">${branchPaths}</g>` +
    `<path d="${trunk}" stroke="#ffffff" stroke-width="2.4"/>` +
    `</svg>`
  );
}
