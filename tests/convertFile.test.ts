import { beforeEach, describe, expect, it, vi } from 'vitest';
import { convertFile, type ConvertContext } from '../src/lib/convertFile';
import { KINDS, outputsFor, type Kind } from '../src/lib/formats';
import { PdfPasswordError } from '../src/lib/pdf';
import { DEFAULT_SETTINGS } from '../src/lib/settings';
import * as pdf from '../src/lib/pdf';
import * as ff from '../src/lib/ffmpegClient';

// The pipelines themselves have their own tests; here only the routing is under test.
const { called, spy } = vi.hoisted(() => {
  const called: string[] = [];
  return { called, spy: (name: string, out: unknown = new Blob([name])) => vi.fn(async (..._args: unknown[]) => { called.push(name); return out; }) };
});
vi.mock('../src/lib/docs', () => ({ convertDoc: spy('convertDoc', { blob: new Blob(['doc']), multi: false }) }));
vi.mock('../src/lib/animImage', () => ({ convertAnimImage: spy('convertAnimImage') }));
vi.mock('../src/lib/imageConvert', () => ({ convertImage: spy('convertImage'), convertToIco: spy('convertToIco') }));
vi.mock('../src/lib/ffmpegClient', () => ({ convertMedia: spy('convertMedia'), isEngineReady: vi.fn(() => false) }));
vi.mock('../src/lib/ocr', () => ({
  imageToText: spy('imageToText'), ocrLangs: () => ['eng'],
  withOcr: async (_l: unknown, _c: unknown, fn: (read: unknown) => unknown) => fn(null),
}));
vi.mock('../src/lib/pdf', async () => {
  class PdfPasswordError extends Error {}
  return {
    PdfPasswordError, imageToPdf: spy('imageToPdf'), mergeToPdf: spy('mergeToPdf'), rasterizePdf: spy('rasterizePdf'),
    pdfToImages: spy('pdfToImages', { blob: new Blob(['zip']), multi: true }), pdfToText: spy('pdfToText'),
  };
});

const SOURCE: Record<Kind, string> = { image: 'a.png', audio: 'a.wav', video: 'a.mov', pdf: 'a.pdf', doc: 'a.md' };
const ctx = (over: Partial<ConvertContext> = {}): ConvertContext => ({
  settings: DEFAULT_SETTINGS, quality: 0.9, lang: 'en', askOcr: async () => true, onProgress: () => {}, ...over,
});
const run = async (kind: Kind, target: string, over?: Partial<ConvertContext>) => {
  called.length = 0;
  const out = await convertFile(new File(['x'], SOURCE[kind]), kind, target, ctx(over));
  return { out, called: [...called] };
};

beforeEach(() => vi.clearAllMocks());

describe('convertFile', () => {
  it('has a pipeline for every format the app offers', async () => {
    for (const { kind } of KINDS) {
      for (const target of outputsFor(kind, new File(['x'], SOURCE[kind]))) {
        const { out, called } = await run(kind, target);
        expect(out.blob, `${kind} → ${target}`).toBeInstanceOf(Blob);
        expect(called.length, `${kind} → ${target}`).toBeGreaterThan(0);
      }
    }
  });

  it('keeps animation frames, makes icons and reads text with their own pipelines', async () => {
    expect((await run('image', 'gif')).called).toEqual(['convertAnimImage']);
    expect((await run('image', 'ico')).called).toEqual(['convertToIco']);
    expect((await run('image', 'txt')).called).toEqual(['imageToText']);
    expect((await run('image', 'pdf')).called).toEqual(['imageToPdf']);
    expect((await run('image', 'webp')).called).toEqual(['convertImage']);
  });

  it('says when the result is several files in a ZIP', async () => {
    expect((await run('pdf', 'png')).out.multi).toBe(true);
    expect((await run('pdf', 'pdf')).out.multi).toBe(false);
  });

  it('redraws a PDF it cannot decrypt, but asks when the password is the problem', async () => {
    vi.mocked(pdf.mergeToPdf).mockRejectedValueOnce(new Error('qpdf'));
    expect((await run('pdf', 'pdf')).called).toEqual(['rasterizePdf']);
    vi.mocked(pdf.mergeToPdf).mockRejectedValueOnce(new (PdfPasswordError as unknown as new () => Error)());
    await expect(run('pdf', 'pdf')).rejects.toBeInstanceOf(PdfPasswordError);
  });

  it('reports the engine: loading before its first job, then ready or failed', async () => {
    const states: string[] = [];
    await run('audio', 'mp3', { onEngine: (s) => states.push(s) });
    expect(states).toEqual(['loading', 'ready']);
    states.length = 0;
    vi.mocked(ff.convertMedia).mockRejectedValueOnce(new Error('offline'));
    await expect(run('audio', 'mp3', { onEngine: (s) => states.push(s) })).rejects.toThrow('offline');
    expect(states).toEqual(['loading', 'error']);
  });
});
