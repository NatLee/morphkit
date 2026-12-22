// Generates the MorphKit PWA icons (PNG) from the brand mark, with no native dependency: an m on a
// black sign, its first arch round, its second square. Same mark as components/BrandMark.tsx and the
// favicon in index.html. Drawn from signed distances with one pixel of smoothing, encoded by the
// project's own upng-js. Then writes a hash of each picture into its URL in the manifest and
// index.html: phones only fetch an app's icon again when its address changes.
// Run from the repo root: node scripts/gen-icons.mjs
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import UPNG from 'upng-js';

const OUT = join(process.cwd(), 'public', 'icons');
mkdirSync(OUT, { recursive: true });

// light tokens from src/styles.css: --bar, --bar-ink, --accent
const SIGN = [0x15, 0x18, 0x1c];
const INK = [0xff, 0xff, 0xff];
const ACCENT = [0xff, 0xcb, 0x05];

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Signed distance to a rectangle with rounded corners; negative inside. */
function box(x, y, cx, cy, hw, hh, r = 0) {
  const dx = Math.abs(x - cx) - hw + r;
  const dy = Math.abs(y - cy) - hh + r;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
}

/** Signed distance to the round arch: a 5-unit stroke along half a circle and its two legs, down to y = 25. */
function roundArch(x, y) {
  const line = y < 14 ? Math.abs(Math.hypot(x - 11.5, y - 14) - 4.5) : Math.min(Math.abs(x - 7), Math.abs(x - 16));
  return Math.max(line - 2.5, y - 25);
}

// The mark on the favicon's 32-unit grid, bottom to top: [colour, distance]
const LAYERS = [
  [ACCENT, (x, y) => Math.min(box(x, y, 21.75, 9.5, 5.75, 2.5), box(x, y, 25, 16, 2.5, 9))],
  [INK, roundArch],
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

/** Puts the picture's hash in every link to it. */
function stamp(name, hash) {
  for (const file of ['public/manifest.webmanifest', 'index.html']) {
    const text = readFileSync(file, 'utf8');
    writeFileSync(file, text.replace(new RegExp(`(icons/${name})(\\?v=\\w+)?`, 'g'), `$1?v=${hash}`));
  }
}

function save(name, size, corner, scale) {
  const png = Buffer.from(UPNG.encode([renderIcon(size, corner, scale).buffer], size, size, 0));
  writeFileSync(join(OUT, name), png);
  stamp(name, createHash('sha256').update(png).digest('hex').slice(0, 8));
  console.log('wrote', name, `${size}px`, `${png.length} B`);
}

save('icon-192.png', 192, 6, 1);
save('icon-512.png', 512, 6, 1);
save('maskable-512.png', 512, 0, 0.85);
save('apple-touch-icon.png', 180, 0, 0.92);
