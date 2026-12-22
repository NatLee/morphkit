// The offline cache (public/sw.js) must not keep files that change without changing their name:
// the app's icon and manifest stayed on the first version a browser ever saw.
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const SOURCE = readFileSync('public/sw.js', 'utf8');
const SITE = 'https://example.test/morphkit/';

type Handler = (e: unknown) => void;

/** Runs sw.js against a pretend network and cache. */
function startWorker() {
  const store = new Map<string, string>();
  const net = new Map<string, string>();
  let online = true;
  const keyOf = (k: string | { url: string }) => new URL(typeof k === 'string' ? k : k.url, SITE).href;
  const response = (body: string) => ({ ok: true, body, clone: () => response(body) });
  const caches = {
    open: async () => ({
      addAll: async () => {},
      put: async (k: string | { url: string }, r: { body: string }) => void store.set(keyOf(k), r.body),
    }),
    match: async (k: string | { url: string }) => {
      const body = store.get(keyOf(k));
      return body === undefined ? undefined : response(body);
    },
    keys: async () => [],
  };
  const fetch = vi.fn(async (req: { url: string }) => {
    if (!online) throw new TypeError('offline');
    return response(net.get(req.url) ?? 'nothing');
  });
  const handlers: Record<string, Handler> = {};
  const self = {
    location: new URL(`${SITE}sw.js`),
    addEventListener: (type: string, fn: Handler) => { handlers[type] = fn; },
  };
  new Function('self', 'caches', 'fetch', SOURCE)(self, caches, fetch);

  return {
    net,
    fetch,
    goOffline: () => { online = false; },
    async get(path: string, mode = 'no-cors'): Promise<string | undefined> {
      let answer: Promise<{ body: string }> | undefined;
      handlers.fetch({
        request: { url: new URL(path, SITE).href, method: 'GET', mode },
        respondWith: (p: Promise<{ body: string }>) => { answer = p; },
      });
      const body = (await answer)?.body;
      await new Promise((r) => setTimeout(r)); // the copy is stored after the answer
      return body;
    },
  };
}

describe('service worker', () => {
  let sw: ReturnType<typeof startWorker>;
  const put = (path: string, body: string) => sw.net.set(new URL(path, SITE).href, body);
  beforeEach(() => { sw = startWorker(); });

  it.each(['icons/icon-192.png', 'manifest.webmanifest'])('%s follows the site, and still works offline', async (path) => {
    put(path, 'old');
    expect(await sw.get(path)).toBe('old');
    put(path, 'new');
    expect(await sw.get(path)).toBe('new');
    sw.goOffline();
    expect(await sw.get(path)).toBe('new');
  });

  it.each(['assets/index-abc123.js', 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/ffmpeg-core.wasm'])(
    '%s is downloaded once', async (path) => {
      put(path, 'code');
      await sw.get(path);
      expect(await sw.get(path)).toBe('code');
      expect(sw.fetch).toHaveBeenCalledTimes(1);
    });

  it('any address of the app opens the page offline', async () => {
    put('./', 'page');
    await sw.get('./', 'navigate');
    sw.goOffline();
    expect(await sw.get('./?from=home', 'navigate')).toBe('page');
  });

  it('leaves other hosts alone', async () => {
    expect(await sw.get('https://elsewhere.test/x.js')).toBeUndefined();
    expect(sw.fetch).not.toHaveBeenCalled();
  });
});
