// The mark is drawn in several places that cannot share code (a component, the favicon, two pictures,
// the generated icons). They must stay the same mark, and the icon links must follow the pictures.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (file: string) => readFileSync(file, 'utf8');
const strokes = [...read('src/components/BrandMark.tsx').matchAll(/ d="([^"]+)"/g)].map((m) => m[1]);

describe('the mark', () => {
  it('has a round arch and a square one', () => expect(strokes).toHaveLength(2));

  it.each(['index.html', 'docs/images/cover.html', 'docs/images/formats.html'])('%s draws the same one', (file) => {
    for (const d of strokes) expect(read(file)).toContain(d);
  });

  // run `node scripts/gen-icons.mjs` when this fails: it draws the icons and updates the links
  it.each(['public/manifest.webmanifest', 'index.html'])('%s links to the icons as they are now', (file) => {
    const links = [...read(file).matchAll(/icons\/([\w-]+\.png)(?:\?v=(\w+))?/g)];
    expect(links.length).toBeGreaterThan(0);
    for (const [, name, version] of links) {
      const hash = createHash('sha256').update(readFileSync(`public/icons/${name}`)).digest('hex');
      expect(version, name).toBe(hash.slice(0, 8));
    }
  });
});
