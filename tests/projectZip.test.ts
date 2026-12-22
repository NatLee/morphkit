import { describe, expect, it } from 'vitest';
import { strToU8, zipSync } from 'fflate';
import { isBackupName, packProject, unpackProject } from '../src/lib/projectZip';
import { emptyMixer, emptyProject, type AssetRec, type PdfDoc, type ProjectRec } from '../src/lib/studioTypes';

describe('project backups', () => {
  it('bring back the whole document and its files, under new ids', async () => {
    const p: ProjectRec = {
      ...emptyProject('pdf', 'Contract'), outFormat: 'docx', deletedAt: 5,
      pdfDoc: { pages: [{ src: { kind: 'pdf', asset: 'a1', index: 1 }, rotate: 90 }], xo: { title: 'Signed' } } as unknown as PdfDoc,
    };
    const file: AssetRec = { id: 'a1', projectId: p.id, name: 'contract.pdf', kind: 'pdf', blob: new Blob(['%PDF'], { type: 'application/pdf' }), addedAt: 3 };
    const { project, assets } = await unpackProject(await packProject(p, [file]), 1000);
    expect(assets).toHaveLength(1);
    expect(assets[0]).toMatchObject({ name: 'contract.pdf', kind: 'pdf', projectId: project.id, addedAt: 3 });
    expect(assets[0].blob.size).toBe(4);
    expect(assets[0].id).not.toBe('a1');
    expect(project.id).not.toBe(p.id);
    expect(project.pdfDoc).toEqual({ pages: [{ src: { kind: 'pdf', asset: assets[0].id, index: 1 }, rotate: 90 }], xo: { title: 'Signed' } });
    expect(project).toMatchObject({ name: 'Contract', outFormat: 'docx', exportedAt: 1000, updatedAt: 1000 });
    expect(project.deletedAt).toBeUndefined();
  });

  it('reads ZIPs made before projects held a page list', async () => {
    const zip = zipSync({
      'project.json': strToU8(JSON.stringify({ name: 'Old', type: 'pdf', mixer: emptyMixer(), pdfAssetId: 'a1', assets: [{ id: 'a1', name: 'x.pdf', kind: 'pdf', addedAt: 1, type: 'application/pdf' }] })),
      'assets/a1': new Uint8Array([1]),
    });
    const { project, assets } = await unpackProject(new Blob([zip.slice()]));
    expect(project.inbox).toEqual([{ asset: assets[0].id }]);
  });

  it('refuses a ZIP that is not a backup, and knows renamed ones', async () => {
    await expect(unpackProject(new Blob([zipSync({ 'readme.txt': strToU8('hi') }).slice()]))).rejects.toThrow('not a MorphKit backup');
    expect(isBackupName('Poster.morphkit (1).zip')).toBe(true);
    expect(isBackupName('Poster.pdf')).toBe(false);
  });
});
