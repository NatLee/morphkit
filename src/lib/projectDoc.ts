import type { MediaEdit } from '../types';
import { detectKind } from './formats';
import { projectNameFrom } from './projectFiles';
import { emptyMixer, emptyProject, uid, type AssetRec, type InboxItem, type MixerDoc, type ProjectRec, type ProjectType } from './studioTypes';

/** Pure operations on project records: a new one from files, old records, removed files, new ids. */

/** A file that starts a project, with the trim and volume set on the home page. */
export interface StartFile { file: File; edit?: MediaEdit }

/** Which part of a sound or video goes into the project. */
function inboxItem(asset: string, edit?: MediaEdit): InboxItem {
  return {
    asset,
    ...(edit?.trimEnd ? { trim: [edit.trimStart ?? 0, edit.trimEnd] as [number, number] } : {}),
    ...(edit?.volume != null && edit.volume !== 1 ? { gain: edit.volume } : {}),
  };
}

/**
 * A new project holding these files. They wait in its inbox: the workspace puts them to use when it
 * opens, exactly as if they had been dropped into it. The first file names the project.
 */
export function projectFromFiles(files: readonly StartFile[], type: ProjectType, fallbackName: string): { project: ProjectRec; assets: AssetRec[] } {
  const project = emptyProject(type, projectNameFrom(files[0].file.name) || fallbackName);
  const assets = files.map(({ file }, i): AssetRec => ({
    // addedAt: the order the user gave them in
    id: uid(), projectId: project.id, name: file.name, kind: detectKind(file) ?? 'unknown', blob: file, addedAt: project.createdAt + i,
  }));
  return { project: { ...project, inbox: assets.map((a, i) => inboxItem(a.id, files[i].edit)) }, assets };
}

/** Fields only records written before 2026-12 have; `upgradeProject` is the one place that knows them. */
interface OldFields { pdfAssetId?: string | null; gifAssetId?: string | null }

/**
 * Bring a stored record up to the current shape. PDF and GIF projects used to point at ONE file that
 * the editor overwrote; now they hold a page / frame list and leave the files alone, so that file
 * simply waits in the inbox and is laid out when the project is opened. Runs on everything read from
 * IndexedDB and from backup ZIPs; can go when no such records are left (backups live for years: keep).
 */
export function upgradeProject(stored: ProjectRec): ProjectRec {
  const { pdfAssetId, gifAssetId, ...rest } = stored as ProjectRec & OldFields;
  const p: ProjectRec = { ...rest, type: rest.type ?? 'audio', mixer: rest.mixer ?? emptyMixer() };
  const old = p.type === 'pdf' && !p.pdfDoc ? pdfAssetId : p.type === 'gif' && !p.gifDoc ? gifAssetId : null;
  if (old && !p.inbox?.some((i) => i.asset === old)) p.inbox = [{ asset: old }, ...(p.inbox ?? [])];
  return p;
}

/** Every string in a record that is one of these ids, wherever it sits. */
export function assetsUsedBy(p: ProjectRec, assets: readonly AssetRec[]): Set<string> {
  const ids = new Set(assets.map((a) => a.id));
  const used = new Set<string>();
  const walk = (v: unknown) => {
    if (typeof v === 'string') { if (ids.has(v)) used.add(v); }
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk({ ...p, inbox: undefined });
  return used;
}

/** The record with some asset ids replaced, wherever they sit (a backup gets fresh ids on import). */
export function withNewIds<T>(value: T, ids: Readonly<Record<string, string>>): T {
  const swap = (v: unknown): unknown => {
    if (typeof v === 'string') return ids[v] ?? v;
    if (Array.isArray(v)) return v.map(swap);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, swap(x)]));
    return v;
  };
  return swap(value) as T;
}

/** What is left of a project once a file is gone: its clips, pages, frames and the picture it stood on. */
export function withoutAsset(p: ProjectRec, id: string): Partial<ProjectRec> {
  const strip = (m: MixerDoc): MixerDoc => ({ tracks: m.tracks.map((tr) => ({ ...tr, clips: tr.clips.filter((c) => c.assetId !== id) })) });
  const patch: Partial<ProjectRec> = { mixer: strip(p.mixer), inbox: p.inbox?.filter((i) => i.asset !== id) };
  if (p.videoDoc) {
    const gone = p.videoDoc.videoAssetId === id;
    patch.videoDoc = { ...p.videoDoc, mixer: strip(p.videoDoc.mixer), ...(gone ? { videoAssetId: null, trimStart: 0, trimEnd: 0 } : {}) };
  }
  if (p.imageDoc?.baseAssetId === id) patch.imageDoc = { ...p.imageDoc, baseAssetId: null };
  if (p.textAssetId === id) patch.textAssetId = null;
  if (p.pdfDoc) patch.pdfDoc = { ...p.pdfDoc, pages: p.pdfDoc.pages.filter((pg) => !('asset' in pg.src) || pg.src.asset !== id) };
  if (p.gifDoc) {
    const frames = p.gifDoc.frames.filter((f) => f.asset !== id);
    if (!frames.length) patch.gifDoc = null;
    else if (frames.length !== p.gifDoc.frames.length) {
      const last = frames.length - 1;
      const fit = (n: number) => Math.min(n, last);
      patch.gifDoc = {
        ...p.gifDoc, frames, range: [0, last],
        caps: p.gifDoc.caps.map((c) => ({ ...c, from: fit(c.from), to: fit(c.to) })),
      };
    }
  }
  return patch;
}

/** The asset a project card shows, and the one its details describe. */
export function primaryAsset(p: ProjectRec, list: readonly AssetRec[]): AssetRec | null {
  const id = p.imageDoc?.baseAssetId ?? p.gifDoc?.frames[0]?.asset ?? p.videoDoc?.videoAssetId ?? p.textAssetId
    ?? p.pdfDoc?.pages.find((pg) => 'asset' in pg.src && pg.src.asset)?.src;
  const wanted = typeof id === 'string' ? id : id && 'asset' in id ? id.asset : p.inbox?.[0]?.asset;
  return list.find((a) => a.id === wanted) ?? list.find((a) => a.kind === 'image') ?? list.find((a) => a.kind === 'video') ?? null;
}
