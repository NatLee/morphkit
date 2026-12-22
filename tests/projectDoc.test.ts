import { describe, expect, it } from 'vitest';
import { assetsUsedBy, primaryAsset, projectFromFiles, upgradeProject, withNewIds, withoutAsset } from '../src/lib/projectDoc';
import { emptyMixer, emptyProject, type AssetRec, type GifDoc, type PdfDoc, type PdfDocPage, type PdfDocSource, type ProjectRec } from '../src/lib/studioTypes';

const asset = (id: string, kind = 'pdf'): AssetRec => ({ id, projectId: 'p', name: `${id}.x`, kind, blob: new Blob(['x']), addedAt: 1 });
const page = (src: PdfDocSource): PdfDocPage => ({ src, intrinsic: 0, rotate: 0, flipH: false, flipV: false, w: 10, h: 10, notes: [], watermark: false });
const pdf = (...pages: PdfDocPage[]): ProjectRec => ({ ...emptyProject('pdf', 'P'), pdfDoc: { pages } as unknown as PdfDoc });
const gif = (...assets: string[]): ProjectRec => ({
  ...emptyProject('gif', 'G'),
  gifDoc: {
    w: 1, h: 1, frames: assets.map((a) => ({ asset: a, index: 0, delay: 100 })), range: [0, assets.length - 1],
    caps: [{ id: 1, text: 'hi', size: 10, color: '#fff', x: 0, y: 0, from: 0, to: assets.length - 1 }],
  } as unknown as GifDoc,
});

describe('a project from files', () => {
  it('stores every file in order and lets them wait in the inbox', () => {
    const files = ['a.pdf', 'b.jpg'].map((n) => ({ file: new File(['x'], n) }));
    const { project, assets } = projectFromFiles(files, 'pdf', 'Untitled');
    expect(project).toMatchObject({ type: 'pdf', name: 'a' });
    expect(assets.map((a) => [a.name, a.kind, a.projectId])).toEqual([['a.pdf', 'pdf', project.id], ['b.jpg', 'image', project.id]]);
    expect(assets[1].addedAt).toBeGreaterThan(assets[0].addedAt);
    expect(project.inbox).toEqual(assets.map((a) => ({ asset: a.id })));
  });

  it('keeps the trim and volume set on the home page', () => {
    const { project } = projectFromFiles([{ file: new File(['x'], 'a.mp3'), edit: { trimStart: 2, trimEnd: 5, volume: 0.5 } as never }], 'audio', 'U');
    expect(project.inbox![0]).toMatchObject({ trim: [2, 5], gain: 0.5 });
  });
});

describe('records written before projects held pages and frames', () => {
  it('puts the one file of an old PDF or GIF project into the inbox', () => {
    const old = { id: 'p', name: 'Old', type: 'pdf', createdAt: 1, updatedAt: 1, mixer: emptyMixer(), pdfAssetId: 'a1' } as ProjectRec;
    const now = upgradeProject(old);
    expect(now.inbox).toEqual([{ asset: 'a1' }]);
    expect(now).not.toHaveProperty('pdfAssetId');
    expect(upgradeProject(now)).toEqual(now); // running it again changes nothing
    expect(upgradeProject({ ...old, type: 'gif', gifAssetId: 'g1' } as ProjectRec).inbox).toEqual([{ asset: 'g1' }]);
  });
  it('reads a record without a type as an audio project', () => {
    expect(upgradeProject({ id: 'p', name: 'x', createdAt: 1, updatedAt: 1, mixer: emptyMixer() } as ProjectRec).type).toBe('audio');
  });
});

describe('files of a project', () => {
  it('finds a used file wherever it is mentioned; waiting is not used', () => {
    const p = { ...pdf(page({ kind: 'pdf', asset: 'a', index: 0 })), inbox: [{ asset: 'b' }] };
    expect([...assetsUsedBy(p, [asset('a'), asset('b')])]).toEqual(['a']);
  });
  it('gives every mention a new id', () => {
    expect(withNewIds(pdf(page({ kind: 'pdf', asset: 'a', index: 2 })), { a: 'z' }).pdfDoc!.pages[0].src).toEqual({ kind: 'pdf', asset: 'z', index: 2 });
  });
  it('takes the pages of a removed file out and keeps the rest', () => {
    const p = pdf(page({ kind: 'pdf', asset: 'a', index: 0 }), page({ kind: 'blank' }), page({ kind: 'image', asset: 'b' }));
    expect(withoutAsset(p, 'a').pdfDoc!.pages.map((x) => x.src.kind)).toEqual(['blank', 'image']);
  });
  it('takes frames out and keeps captions inside the shorter animation', () => {
    const left = withoutAsset(gif('a', 'b', 'b'), 'b').gifDoc!;
    expect(left.frames).toHaveLength(1);
    expect(left.range).toEqual([0, 0]);
    expect(left.caps[0]).toMatchObject({ from: 0, to: 0 });
    expect(withoutAsset(gif('b'), 'b').gifDoc).toBeNull();
  });
  it('shows the first page on the card, or the file still waiting', () => {
    const list = [asset('a'), asset('b')];
    expect(primaryAsset(pdf(page({ kind: 'blank' }), page({ kind: 'pdf', asset: 'b', index: 0 })), list)?.id).toBe('b');
    expect(primaryAsset({ ...emptyProject('pdf', 'x'), inbox: [{ asset: 'a' }] }, list)?.id).toBe('a');
  });
});
