/**
 * Renders the favicons from the umbrella mark (src/components/umbrella-mark.ts) into src/app,
 * where Next picks them up by file name. Run after changing the mark: `npm run icons:render`.
 *
 * - icon.svg: the small mark, for modern browsers' tabs; light lines when the browser is dark.
 * - favicon.ico: 16, 32 and 48px PNGs, for older browsers and other tools.
 * - apple-icon.png: the full mark reversed on ink, for home screens (iOS rounds the corners).
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { ON_INK, ON_LIGHT, markSvg } from '../src/components/umbrella-mark.ts';

const app = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'app');
const DARK_LINES = { ...ON_LIGHT, line: '#ffffff', rib: 'rgb(255 255 255 / 0.8)' };

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<!doctype html><body></body>');

/** Draws an SVG into a canvas at an exact pixel size and returns the PNG bytes. */
async function png(svg: string, size: number) {
  const dataUrl = await page.evaluate(
    async ({ svg, size }) => {
      const img = new Image();
      img.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      canvas.getContext('2d')!.drawImage(img, 0, 0, size, size);
      return canvas.toDataURL('image/png');
    },
    { svg, size },
  );
  return Buffer.from(dataUrl.split(',')[1], 'base64');
}

/** An .ico holding PNG images, which every current browser and Windows reads. */
function ico(images: { size: number; data: Buffer }[]) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2); // icon
  header.writeUInt16LE(images.length, 4);
  let offset = 6 + 16 * images.length;
  const entries = images.map(({ size, data }) => {
    const e = Buffer.alloc(16);
    e.writeUInt8(size >= 256 ? 0 : size, 0);
    e.writeUInt8(size >= 256 ? 0 : size, 1);
    e.writeUInt16LE(1, 4); // colour planes
    e.writeUInt16LE(32, 6); // bits per pixel
    e.writeUInt32LE(data.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += data.length;
    return e;
  });
  return Buffer.concat([header, ...entries, ...images.map((i) => i.data)]);
}

writeFileSync(
  join(app, 'icon.svg'),
  markSvg({ colours: ON_LIGHT, detail: false, line: 3, darkScheme: DARK_LINES }) + '\n',
);

// Below 24px the brand board drops the halo and ribs; 48px has room for them.
const icoImages = [];
for (const size of [16, 32, 48]) {
  const detail = size >= 48;
  icoImages.push({ size, data: await png(markSvg({ colours: ON_LIGHT, detail, line: detail ? 2.4 : 3.2 }), size) });
}
writeFileSync(join(app, 'favicon.ico'), ico(icoImages));

writeFileSync(join(app, 'apple-icon.png'), await png(markSvg({ colours: ON_INK, detail: true, pad: 0.16 }), 180));

await browser.close();
console.log('Wrote src/app/icon.svg, favicon.ico (16, 32, 48) and apple-icon.png (180)');
