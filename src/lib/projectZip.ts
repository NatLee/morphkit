import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { upgradeProject, withNewIds, withoutAsset } from './projectDoc';
import { uid, type AssetRec, type ProjectRec } from './studioTypes';

/** Backup files: `project.json` (the whole record) + every asset under `assets/<id>`. */

export const BACKUP_EXT = '.morphkit.zip';
const MANIFEST = 'project.json';

/** Any ZIP: browsers rename a second download to "x.morphkit (1).zip". `unpackProject` tells whether it is one. */
export const isBackupName = (name: string): boolean => /\.zip$/i.test(name);

type AssetEntry = Pick<AssetRec, 'id' | 'name' | 'kind' | 'addedAt'> & { type?: string };

export async function packProject(p: ProjectRec, assets: readonly AssetRec[]): Promise<Blob> {
  // everything the project knows goes in; when it was deleted or backed up is about this browser only
  const { id: _id, deletedAt: _deleted, exportedAt: _exported, ...rec } = p;
  const list: AssetEntry[] = assets.map((a) => ({ id: a.id, name: a.name, kind: a.kind, addedAt: a.addedAt, type: a.blob.type }));
  const entries: Record<string, Uint8Array> = { [MANIFEST]: strToU8(JSON.stringify({ ...rec, assets: list })) };
  for (const a of assets) entries[`assets/${a.id}`] = new Uint8Array(await a.blob.arrayBuffer());
  return new Blob([zipSync(entries).slice()], { type: 'application/zip' });
}

/** Read a backup into a new project with ids of its own. Throws when the ZIP is not one. */
export async function unpackProject(file: Blob, now = Date.now()): Promise<{ project: ProjectRec; assets: AssetRec[] }> {
  const zip = unzipSync(new Uint8Array(await file.arrayBuffer()));
  if (!zip[MANIFEST]) throw new Error('not a MorphKit backup');
  const { assets: entries = [], ...stored } = JSON.parse(strFromU8(zip[MANIFEST])) as ProjectRec & { assets?: AssetEntry[] };
  const pid = uid();
  const ids: Record<string, string> = {};
  const assets: AssetRec[] = [];
  const missing: string[] = [];
  for (const a of entries) {
    const data = zip[`assets/${a.id}`];
    if (!data) { missing.push(a.id); continue; }
    ids[a.id] = uid();
    assets.push({
      id: ids[a.id], projectId: pid, name: a.name, kind: a.kind, addedAt: a.addedAt,
      blob: new Blob([data.slice()], { type: a.type || 'application/octet-stream' }),
    });
  }
  let project = upgradeProject({ ...stored, id: pid, name: stored.name || projectFallback(assets), createdAt: now, updatedAt: now });
  for (const id of missing) project = { ...project, ...withoutAsset(project, id) };
  // fresh from its own backup: it is backed up
  return { project: { ...withNewIds(project, ids), exportedAt: now }, assets };
}

const projectFallback = (assets: readonly AssetRec[]): string => assets[0]?.name ?? 'MorphKit';
