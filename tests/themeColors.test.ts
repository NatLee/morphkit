import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The browser paints its own frame (address bar, title bar, splash screen) before our CSS exists, so
 * those colours are written out again outside styles.css. They have to be the ones of the top bar.
 */
const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8');
const css = read('src/styles.css');
const token = (theme: string, name: string) => {
  const block = css.slice(css.indexOf(`:root[data-theme='${theme}'] {`));
  return block.match(new RegExp(`--${name}: (#[0-9a-f]{6});`))![1];
};

describe('colours the browser needs before the stylesheet', () => {
  const light = token('light', 'bar');
  const dark = token('dark', 'bar');

  it('index.html, first paint', () => {
    expect(read('index.html')).toContain(`t === 'dark' ? '${dark}' : '${light}'`);
    expect(read('index.html')).toContain(`name="theme-color" content="${light}"`);
  });

  it('App, when the theme changes', () => {
    expect(read('src/App.tsx')).toMatch(new RegExp(`THEME_COLORS.*light: '${light}'.*dark: '${dark}'`));
  });

  it('the installed app', () => {
    const manifest = JSON.parse(read('public/manifest.webmanifest'));
    expect(manifest.theme_color).toBe(light);
    expect(manifest.background_color).toBe(token('light', 'bg'));
  });
});
