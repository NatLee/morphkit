import { vi } from 'vitest';
import type { AssetRec, ProjectRec } from '../../src/lib/studioTypes';

/**
 * lib/idb in memory (jsdom has no IndexedDB). Use it as
 * `vi.mock('../src/lib/idb', () => import('./helpers/memoryDb'))`, fill `db`, and look at the spies.
 */
export const db: { projects: ProjectRec[]; assets: AssetRec[] } = { projects: [], assets: [] };

const put = <T extends { id: string }>(list: T[], rec: T): T[] =>
  (list.some((x) => x.id === rec.id) ? list.map((x) => (x.id === rec.id ? rec : x)) : [...list, rec]);

export const listProjects = vi.fn(async () => db.projects);
export const listAssets = vi.fn(async (id: string) => db.assets.filter((a) => a.projectId === id));
export const putProject = vi.fn(async (p: ProjectRec) => { db.projects = put(db.projects, p); });
export const putAsset = vi.fn(async (a: AssetRec) => { db.assets = put(db.assets, a); });
export const deleteAsset = vi.fn(async (id: string) => { db.assets = db.assets.filter((a) => a.id !== id); });
export const deleteProject = vi.fn(async (id: string) => {
  db.projects = db.projects.filter((p) => p.id !== id);
  db.assets = db.assets.filter((a) => a.projectId !== id);
});
export const storeProject = vi.fn(async ({ project, assets }: { project: ProjectRec; assets: readonly AssetRec[] }) => {
  for (const a of assets) await putAsset(a);
  await putProject(project);
  return project;
});

/** The last record written. */
export const lastPut = (): ProjectRec => putProject.mock.lastCall![0];
