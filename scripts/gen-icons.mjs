// Generates the MorphKit PWA icons (PNG) from the brand mark, with no native dependency: a round
// station, a line, a square station on a black sign. Same mark as components/BrandMark.tsx and the
// favicon in index.html. Drawn from signed distances with one pixel of smoothing, encoded by the
// project's own upng-js. Run from the repo root: node scripts/gen-icons.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import UPNG from 'upng-js';

const OUT = join(process.cwd(), 'public', 'icons');
mkdirSync(OUT, { recursive: true });

// light tokens from src/styles.css: --bar, --bar-ink, --accent
const SIGN = [0x15, 0x18, 0x1c];
const STATION = [0xff, 0xff, 0xff];
const LINE = [0xff, 0xcb, 0x05];

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Signed distance to a rectangle with rounded corners; negative inside. */
function box(x, y, cx, cy, hw, hh, r = 0) {
  const dx = Math.abs(x - cx) - hw + r;
  const dy = Math.abs(y - cy) - hh + r;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
}

// The mark on the favicon's 32-unit grid, bottom to top: [colour, distance]
const LAYERS = [
  [LINE, (x, y) => box(x, y, 16, 16, 8, 2.5)],
  [STATION, (x, y) => Math.hypot(x - 8.5, y - 16) - 5.5],
  [SIGN, (x, y) => Math.hypot(x - 8.5, y - 16) - 2.5],
  [STATION, (x, y) => box(x, y, 23.5, 16, 5.5, 5.5)],
  [SIGN, (x, y) => box(x, y, 23.5, 16, 2.5, 2.5)],
];

/**
 * @param size   output px
 * @param corner corner radius of the sign in grid units; 0 = full bleed (maskable, apple-touch)
 * @param scale  shrinks the mark around the centre (the maskable safe zone)
 */
function renderIcon(size, corner, scale) {
  const px = 32 / size; // grid units per pixel
  const img = new Uint8Array(size * size * 4);
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const x = (col + 0.5) * px;
      const y = (row + 0.5) * px;
      const mx = 16 + (x - 16) / scale;
      const my = 16 + (y - 16) / scale;
      let rgb = SIGN;
      for (const [colour, dist] of LAYERS) {
        const a = clamp(0.5 - (dist(mx, my) * scale) / px, 0, 1);
        if (a > 0) rgb = rgb.map((v, i) => v + (colour[i] - v) * a);
      }
      const alpha = corner ? clamp(0.5 - box(x, y, 16, 16, 16, 16, corner) / px, 0, 1) : 1;
      img.set([...rgb.map(Math.round), Math.round(alpha * 255)], (row * size + col) * 4);
    }
  }
  return img;
}

function save(name, size, corner, scale) {
  const png = Buffer.from(UPNG.encode([renderIcon(size, corner, scale).buffer], size, size, 0));
  writeFileSync(join(OUT, name), png);
  console.log('wrote', name, `${size}px`, `${png.length} B`);
}

save('icon-192.png', 192, 6, 1);
save('icon-512.png', 512, 6, 1);
save('maskable-512.png', 512, 0, 0.78);
save('apple-touch-icon.png', 180, 0, 0.92);
