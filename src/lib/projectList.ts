import { lineColor } from './formats';
import { KIND_ICONS } from './kindIcons';
import { backupState, type ProjectRec, type ProjectType } from './studioTypes';

/**
 * What the Projects page lists: every project, one project type, the ones whose latest state is
 * not in a backup, or the trash. The left rail (a row of chips on phones) picks one.
 */
export type ProjectFilter = 'all' | ProjectType | 'unsaved' | 'trash';

/** The kind icons, plus the project types that are not a file kind of their own. */
export const KIND_GLYPH: Record<string, string> = { ...KIND_ICONS, gif: 'M4 5h16v14H4zM4 9h16M8 5v14M16 5v14', sheet: 'M4 4h16v16H4zM4 9.3h16M4 14.6h16M9.3 4v16M14.6 9.3V20' };
/** Project glyphs drawn as lines; the rest are filled shapes. */
export const LINE_GLYPHS: ReadonlySet<string> = new Set(['gif', 'sheet']);

/** Per project type: its name, what people use it for (`useKey`, the card title when starting one) and what it offers. */
export const TYPE_META: Record<ProjectType, { labelKey: string; useKey: string; descKey: string; glyph: string; color: string }> = {
  audio: { labelKey: 'typeAudio', useKey: 'typeAudioUse', descKey: 'typeAudioDesc', glyph: KIND_GLYPH.audio, color: lineColor('audio') },
  image: { labelKey: 'typeImage', useKey: 'typeImageUse', descKey: 'typeImageDesc', glyph: KIND_GLYPH.image, color: lineColor('image') },
  gif: { labelKey: 'typeGif', useKey: 'typeGifUse', descKey: 'typeGifDesc', glyph: KIND_GLYPH.gif, color: lineColor('gif') },
  video: { labelKey: 'typeVideo', useKey: 'typeVideoUse', descKey: 'typeVideoDesc', glyph: KIND_GLYPH.video, color: lineColor('video') },
  pdf: { labelKey: 'typePdf', useKey: 'typePdfUse', descKey: 'typePdfDesc', glyph: KIND_GLYPH.pdf, color: lineColor('pdf') },
  text: { labelKey: 'typeText', useKey: 'typeTextUse', descKey: 'typeTextDesc', glyph: KIND_GLYPH.doc, color: lineColor('text') },
  sheet: { labelKey: 'typeSheet', useKey: 'typeSheetUse', descKey: 'typeSheetDesc', glyph: KIND_GLYPH.sheet, color: lineColor('sheet') },
};
/** Every project type, in the order the app lists them. */
export const PROJECT_TYPES = Object.keys(TYPE_META) as ProjectType[];

/** Legacy records have no type: they are audio projects (invariant 14). */
export const typeOf = (p: ProjectRec): ProjectType => p.type ?? 'audio';

/** Does a LIVE project belong under this filter? (the trash is its own list) */
export function matchesFilter(p: ProjectRec, filter: ProjectFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'trash') return false;
  if (filter === 'unsaved') return backupState(p) !== 'fresh';
  return typeOf(p) === filter;
}

/**
 * The filter in effect. A choice that has emptied out (the last PDF project was deleted, the trash
 * was emptied, every project got backed up) falls back to everything instead of an empty page.
 */
export function liveFilter(filter: ProjectFilter, projects: readonly ProjectRec[], trashCount: number): ProjectFilter {
  if (filter === 'trash') return trashCount > 0 ? 'trash' : 'all';
  return filter === 'all' || projects.some((p) => matchesFilter(p, filter)) ? filter : 'all';
}

/** How many live projects each filter holds (the numbers on the rail). */
export function filterCounts(projects: readonly ProjectRec[], trashCount: number): Record<ProjectFilter, number> {
  const none = Object.fromEntries(PROJECT_TYPES.map((t) => [t, 0])) as Record<ProjectType, number>;
  const counts = { all: projects.length, unsaved: 0, trash: trashCount, ...none };
  for (const p of projects) {
    counts[typeOf(p)]++;
    if (backupState(p) !== 'fresh') counts.unsaved++;
  }
  return counts;
}

/** Does a project's name hold every word typed in the search box? (case-insensitive) */
export function matchesQuery(p: ProjectRec, query: string): boolean {
  const words = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const name = p.name.toLocaleLowerCase();
  return words.every((w) => name.includes(w));
}

/** The date sections of a list sorted by "last changed": today, the 7 and 30 days before, older. */
export type AgeGroup = 'today' | 'week' | 'month' | 'older';
const DAY_MS = 86_400_000;

export function ageGroup(updatedAt: number, now: number): AgeGroup {
  const midnight = new Date(now);
  midnight.setHours(0, 0, 0, 0);
  if (updatedAt >= midnight.getTime()) return 'today';
  const age = now - updatedAt;
  if (age < 7 * DAY_MS) return 'week';
  if (age < 30 * DAY_MS) return 'month';
  return 'older';
}

/** Split a list (already in the order it is shown) into its date sections; empty sections are left out. */
export function groupByAge(list: readonly ProjectRec[], now: number): { key: AgeGroup; items: ProjectRec[] }[] {
  const order: AgeGroup[] = ['today', 'week', 'month', 'older'];
  const groups = new Map<AgeGroup, ProjectRec[]>(order.map((k) => [k, []]));
  for (const p of list) groups.get(ageGroup(p.updatedAt, now))!.push(p);
  return order.filter((k) => groups.get(k)!.length).map((k) => ({ key: k, items: groups.get(k)! }));
}
