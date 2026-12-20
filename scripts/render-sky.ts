/**
 * Renders the sky's soft artwork (src/components/sky-art.ts) to WebP images in public/sky, so the
 * page never runs a live SVG blur or filter. Run after changing the art: `npm run sky:render`.
 *
 * Uses the Chromium that Playwright installs for the end-to-end tests: each SVG is drawn into a
 * canvas at a fixed size and exported as WebP with transparency.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import {
  BANKS,
  BOLT_BOX,
  CLOUD_ASPECT,
  CLOUD_STORM_TONE,
  boltSvg,
  bowSvg,
  cloudSvg,
  raysSvg,
} from '../src/components/sky-art.ts';

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'sky');
mkdirSync(out, { recursive: true });

type Job = { file: string; w: number; h: number; svg: (size: { w: number; h: number }) => string; filter?: string };

// Soft art scales up without visible loss, so the images are smaller than they are shown.
const cloudW = 2816;
const cloudH = Math.round(cloudW / CLOUD_ASPECT);
const jobs: Job[] = [
  ...BANKS.flatMap((b): Job[] => [
    { file: `cloud-${b.name}.webp`, w: cloudW, h: cloudH, svg: (s) => cloudSvg(b, s) },
    { file: `cloud-${b.name}-storm.webp`, w: cloudW, h: cloudH, svg: (s) => cloudSvg(b, s), filter: CLOUD_STORM_TONE },
  ]),
  { file: 'rays-broad.webp', w: 800, h: 800, svg: (s) => raysSvg('broad', s) },
  { file: 'rays-mid.webp', w: 1200, h: 1200, svg: (s) => raysSvg('mid', s) },
  { file: 'rays-fine.webp', w: 1600, h: 1600, svg: (s) => raysSvg('fine', s) },
  { file: 'bow-primary.webp', w: 1400, h: 1400, svg: (s) => bowSvg('primary', s) },
  { file: 'bow-secondary.webp', w: 1400, h: 1400, svg: (s) => bowSvg('secondary', s) },
  { file: 'bolt.webp', w: BOLT_BOX.w * 2, h: BOLT_BOX.h * 2, svg: (s) => boltSvg(s) },
];

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<!doctype html><body></body>');

for (const job of jobs) {
  const dataUrl = await page.evaluate(
    async ({ svg, w, h, filter }) => {
      const img = new Image();
      img.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d')!;
      if (filter) ctx.filter = filter;
      ctx.drawImage(img, 0, 0, w, h);
      return canvas.toDataURL('image/webp', 0.86);
    },
    { svg: job.svg({ w: job.w, h: job.h }), w: job.w, h: job.h, filter: job.filter },
  );
  const bytes = Buffer.from(dataUrl.split(',')[1], 'base64');
  writeFileSync(join(out, job.file), bytes);
  console.log(`${job.file.padEnd(24)} ${job.w}x${job.h}  ${(bytes.length / 1024).toFixed(0)} KB`);
}

await browser.close();
