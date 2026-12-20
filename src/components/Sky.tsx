'use client';

/* eslint-disable @next/next/no-img-element -- the sky's art is decorative, fixed-size and
   pre-rendered; plain images are composited directly, with nothing for next/image to optimise. */

import { useEffect, useRef, useState } from 'react';
import { preload } from 'react-dom';
import { BRAND } from '@/theme/theme';
import { BANKS, DEPTHS, rainTileSvg } from './sky-art';

export type Sky = 'storm' | 'rain' | 'clearing' | 'bright' | 'sunny' | 'clear';
export type RainbowLevel = 'none' | 'forming' | 'bright' | 'full';

/* ---------------------------------------------------------------------------
 * How the sky stays smooth:
 * - All soft art (clouds, sun rays, rainbows, the bolt) is pre-rendered to images in public/sky
 *   (see sky-art.ts and `npm run sky:render`). Nothing here runs a live blur or filter.
 * - CSS only ever animates transform and opacity, which the graphics card does without
 *   repainting. Only two layers blend (the sun's light and the rainbow).
 * - The sky is one fixed layer under the page, and its animations pause when the tab is hidden.
 * ------------------------------------------------------------------------- */

const art = (name: string) => `/sky/${name}.webp`;

const svgUrl = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

/** Decorative: no alt text, not draggable, and never in the way. */
function Art({ name, className }: { name: string; className: string }) {
  return <img src={art(name)} alt="" className={className} draggable={false} decoding="async" />;
}

/* ---------------- Rain: three depths ----------------
 * Hard-edged streaks, so the tiles are plain SVG; each falls exactly one tile height per loop. */

const RAIN = DEPTHS.map((d) => ({
  name: d.name,
  style: {
    backgroundImage: svgUrl(rainTileSvg(d)),
    backgroundSize: `${d.tileW}px ${d.tileH}px`,
    '--tile-h': `${d.tileH}px`,
    '--fall': `${d.duration}s`,
  } as React.CSSProperties,
}));

function Rain() {
  return (
    <div className="sky-layer sky-rainfall">
      <div className="rain-field">
        {RAIN.map((d) => (
          <div key={d.name} className={`rain-depth rain-${d.name}`} style={d.style} />
        ))}
      </div>
    </div>
  );
}

/* ---------------- Lightning ----------------
 * One subtle strike, the first time the storm shows after the page loads, and never again:
 * a faint glow in the cloud and a single bolt, both fading in and out (opacity only). */

let lightningPlayed = false;

function Lightning({ onDone }: { onDone: () => void }) {
  return (
    <div className="sky-layer sky-lightning" onAnimationEnd={(e) => e.target === e.currentTarget && onDone()}>
      <div className="lightning-glow" />
      <Art name="bolt" className="bolt" />
    </div>
  );
}

/* ---------------- Clouds: banks that part as the quote clears ----------------
 * Each bank has a light copy and a storm-toned copy; the storm copy fades over it as the
 * weather darkens, instead of a live brightness filter. */

function Clouds() {
  return (
    <div className="sky-layer sky-clouds">
      {BANKS.map((b) => (
        <div key={b.name} className={`cloud-bank cloud-${b.name}`}>
          <div className="cloud-drift">
            <div className="cloud-art">
              <Art name={`cloud-${b.name}`} className="cloud-img cloud-light" />
              <Art name={`cloud-${b.name}-storm`} className="cloud-img cloud-storm" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------------- The sun ----------------
 * A soft bright core, and around it the light: a wide bloom and three layers of rays (broad,
 * medium, fine). The light is screened onto the sky as one group. Each ray layer sways a few
 * degrees and shimmers, at its own pace. */

function Sun() {
  return (
    <div className="sky-layer sky-sun">
      <div className="sun">
        <div className="sun-light">
          <div className="sun-bloom" />
          <div className="sun-rays">
            <Art name="rays-broad" className="rays rays-broad" />
            <Art name="rays-mid" className="rays rays-mid" />
            <Art name="rays-fine" className="rays rays-fine" />
          </div>
        </div>
        <div className="sun-core" />
      </div>
    </div>
  );
}

/* ---------------- Rainbow ----------------
 * A double rainbow, sized from the viewport (see .bow-frame) so the legs land in open sky
 * beside and below the page. It fades in on the review, then strengthens to the confirmation. */

function Rainbow() {
  return (
    <div className="sky-layer sky-rainbow">
      <div className="bow-frame">
        <Art name="bow-secondary" className="bow bow-secondary" />
        <Art name="bow-primary" className="bow bow-primary" />
      </div>
    </div>
  );
}

/* ---------------- Lens flare ----------------
 * Soft ghosts strung along a line from the sun down to the lower right, as in the designs. */

const FLARE: {
  t: number;
  size: number;
  kind: 'bubble' | 'dot';
  tint?: 'warm' | 'cool' | 'rose';
}[] = [
  { t: 0.19, size: 22, kind: 'dot' },
  { t: 0.28, size: 64, kind: 'bubble', tint: 'cool' },
  { t: 0.36, size: 12, kind: 'dot' },
  { t: 0.49, size: 26, kind: 'dot', tint: 'rose' },
  { t: 0.66, size: 150, kind: 'bubble' },
  { t: 0.79, size: 54, kind: 'bubble', tint: 'warm' },
  { t: 0.97, size: 230, kind: 'bubble' },
];

function LensFlare() {
  return (
    <div className="sky-layer sky-flare">
      {FLARE.map((g, i) => (
        <span
          key={i}
          className={`flare flare-${g.kind}${g.tint ? ` flare-${g.tint}` : ''}`}
          style={{
            left: `calc(var(--sun-x) + ${(36 * g.t).toFixed(1)}vw)`,
            top: `calc(var(--sun-y) + ${(88 * g.t).toFixed(1)}vh)`,
            width: g.size,
            height: g.size,
          }}
        />
      ))}
    </div>
  );
}

/* ---------------- The whole sky ---------------- */

export function SkyBackdrop({ sky, rainbow = 'none' }: { sky?: Sky; rainbow?: RainbowLevel }) {
  const ref = useRef<HTMLDivElement>(null);
  const [lightningDone, setLightningDone] = useState(lightningPlayed);

  // Fetch the clouds first: they are the first thing anyone sees.
  if (BRAND.weather) {
    for (const b of BANKS) {
      preload(art(`cloud-${b.name}`), { as: 'image', fetchPriority: 'high' });
      preload(art(`cloud-${b.name}-storm`), { as: 'image', fetchPriority: 'high' });
    }
  }

  // Lightning plays only if the page opens on the storm, and only once.
  useEffect(() => {
    const finish = () => {
      lightningPlayed = true;
      setLightningDone(true);
    };
    if (lightningPlayed) return;
    if (sky !== 'storm') return finish();
    // In case the strike ended before the page was interactive, or is cut short.
    const timer = window.setTimeout(finish, 4000);
    return () => window.clearTimeout(timer);
    // Only the sky the page opened on matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Nothing animates while the tab is hidden.
  useEffect(() => {
    const sync = () => {
      if (document.hidden) ref.current?.setAttribute('data-paused', '');
      else ref.current?.removeAttribute('data-paused');
    };
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, []);

  if (!BRAND.weather) return <div className="sky" aria-hidden="true" style={{ background: 'var(--t-haze)' }} />;
  return (
    <div
      ref={ref}
      className="sky"
      data-sky={sky}
      data-rainbow={rainbow}
      data-lightning={lightningDone ? 'done' : undefined}
      aria-hidden="true"
    >
      <div className="sky-layer sky-storm" />
      <div className="sky-layer sky-rain" />
      <div className="sky-layer sky-bright" />
      <div className="sky-layer sky-sunny" />
      <div className="sky-layer sky-clear" />
      <Rainbow />
      <Sun />
      <Clouds />
      {!lightningDone && (
        <Lightning
          onDone={() => {
            lightningPlayed = true;
            setLightningDone(true);
          }}
        />
      )}
      <Rain />
      <LensFlare />
    </div>
  );
}
