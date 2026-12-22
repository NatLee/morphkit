import { DOC_OUTPUTS, docTypeOf, EXTENSIONS, extOf, isTextDoc, outputsFor, SAME_FORMAT, type Kind } from './formats';
import type { AssetRec, GifDoc, ProjectRec, ProjectType } from './studioTypes';

/**
 * Which files go into which project, and what comes out. The one table behind "open as project",
 * importing, dropping and the download button — nothing else decides whether a project takes a file.
 */

/** What is known about a file before opening it. */
export interface FileLike { name: string; kind: string; mime?: string }

/** File kinds as projects see them: animations are not stills, a Word file is not plain text. */
type FileClass = 'image' | 'anim' | 'audio' | 'video' | 'pdf' | 'text' | 'rich' | 'sheet';

const ANIMATED_EXT = new Set(['gif', 'apng']);
const ANIMATED_MIME = new Set(['image/gif', 'image/apng']);

export function isAnimated(f: { name: string; mime?: string }): boolean {
  return ANIMATED_EXT.has(extOf(f.name)) || ANIMATED_MIME.has(f.mime ?? '');
}

function classOf(f: FileLike): FileClass | null {
  if (f.kind === 'image') return isAnimated(f) ? 'anim' : 'image';
  if (f.kind === 'audio' || f.kind === 'video' || f.kind === 'pdf') return f.kind;
  if (f.kind !== 'doc') return null;
  return docTypeOf(f) === 'sheet' ? 'sheet' : isTextDoc(f) ? 'text' : 'rich';
}

/** `as-is`: the editor takes it · `frames`: the user picks a moment of the video · `to`: converted first. */
export type FileUse = 'as-is' | 'frames' | { to: string };

const ACCEPTS: Record<ProjectType, Partial<Record<FileClass, FileUse>>> = {
  audio: { audio: 'as-is', video: 'as-is' },
  image: { image: 'as-is', anim: 'as-is', video: 'frames' },
  gif: { image: 'as-is', anim: 'as-is', video: 'frames' },
  video: { video: 'as-is', audio: 'as-is', anim: { to: 'mp4' } },
  pdf: { pdf: 'as-is', image: 'as-is', anim: 'as-is', text: { to: 'pdf' }, rich: { to: 'pdf' }, sheet: { to: 'pdf' } },
  text: { text: 'as-is', rich: { to: 'md' } },
  sheet: { sheet: 'as-is' },
};

/** How a project of this type uses the file; null = it has no use for it. */
export function useIn(type: ProjectType, f: FileLike): FileUse | null {
  const c = classOf(f);
  return (c && ACCEPTS[type][c]) ?? null;
}

/** `accept` for the file pickers of a project: only what it has a use for. */
export const acceptFor = (type: ProjectType): string =>
  (Object.entries(EXTENSIONS) as [Kind, readonly string[]][])
    .flatMap(([kind, exts]) => exts.filter((e) => useIn(type, { name: `x.${e}`, kind })).map((e) => `.${e}`))
    .join(',');

/** The project one file starts. */
const STARTS: Record<FileClass, ProjectType> = {
  image: 'image', anim: 'gif', audio: 'audio', video: 'video', pdf: 'pdf', text: 'text', rich: 'text', sheet: 'sheet',
};
export function projectTypeFor(f: FileLike): ProjectType | null {
  const c = classOf(f);
  return c && STARTS[c];
}

/** Projects that edit one document at a time: several files cannot share one. */
const SINGLE_DOCUMENT: ReadonlySet<ProjectType> = new Set(['text', 'sheet']);
/** A video project needs something to look at: sounds alone make an audio project. */
const NEEDS_PICTURE: ReadonlySet<FileClass> = new Set(['video', 'anim']);

/**
 * The project types that can take ALL these files together, best guess first: what the files start on
 * their own, then the rest. Empty = they have nothing in common (open one project per file).
 */
export function projectTypesFor(files: readonly FileLike[]): ProjectType[] {
  const classes = files.map(classOf);
  if (!files.length || classes.includes(null)) return [];
  const own = classes.map((c) => STARTS[c as FileClass]);
  const order = [...new Set([...own, ...(Object.keys(ACCEPTS) as ProjectType[])])];
  return order.filter((type) => {
    if (SINGLE_DOCUMENT.has(type) && files.length > 1) return false;
    if (type === 'video' && !classes.some((c) => NEEDS_PICTURE.has(c as FileClass))) return false;
    // picking a moment in every single video is not "put them together"
    return files.every((f) => { const u = useIn(type, f); return u && u !== 'frames'; });
  });
}

/** The name a project gets from its first file. */
const MAX_NAME = 80;
export function projectNameFrom(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, '').trim().slice(0, MAX_NAME);
}

// ---------- what comes out ----------

/** The file kind of a finished project: which formats it can become (lib/formats). */
export const RESULT_KIND: Record<ProjectType, Kind> = {
  audio: 'audio', image: 'image', gif: 'image', video: 'video', pdf: 'pdf', text: 'doc', sheet: 'doc',
};

/** What the workspace renders before any conversion; text and sheets are their own file. */
const RENDERS_AS: Partial<Record<ProjectType, string>> = { audio: 'wav', image: 'png', gif: 'gif', video: 'mp4', pdf: 'pdf' };
/** The format the download button starts with. */
const FIRST_FORMAT: Partial<Record<ProjectType, string>> = { audio: 'mp3', image: 'png', gif: 'gif', video: 'mp4', pdf: 'pdf', text: 'pdf' };

/** A file's format under its usual name (jpeg → jpg, htm → html). */
export function formatOf(name: string): string {
  const ext = extOf(name);
  return SAME_FORMAT[ext] ?? ext;
}

const DOC_FORMATS: ReadonlySet<string> = new Set(Object.values(DOC_OUTPUTS).flat());

/**
 * Formats a project can be downloaded as: its own first, then everything the home page can turn that
 * file into. `doc` is the document of a text/sheet project.
 */
export function projectFormats(type: ProjectType, doc?: { name: string }): string[] {
  if (!RENDERS_AS[type] && !doc) return []; // no document yet: nothing to name a format after
  const own = RENDERS_AS[type] ?? formatOf(doc!.name);
  const outs = outputsFor(RESULT_KIND[type], doc as File | undefined);
  return [...new Set([...(RENDERS_AS[type] || DOC_FORMATS.has(own) ? [own] : []), ...outs])];
}

/** The two animated formats a GIF project makes itself, without a conversion. */
export type AnimFormat = GifDoc['outFmt'];
export const animFormat = (f?: string): AnimFormat | undefined => (f === 'gif' || f === 'apng' ? f : undefined);

/** The format on the download button: the user's last pick while it still applies. */
export function downloadFormat(p: ProjectRec, formats: readonly string[]): string {
  const type = p.type ?? 'audio';
  const first = type === 'gif' ? p.gifDoc?.outFmt : FIRST_FORMAT[type];
  return [p.outFormat, first].find((f) => f && formats.includes(f)) ?? formats[0];
}

/** Is there anything to download yet? */
export function hasResult(p: ProjectRec): boolean {
  switch (p.type ?? 'audio') {
    case 'audio': return p.mixer.tracks.some((t) => t.clips.length > 0);
    case 'image': return !!p.imageDoc?.baseAssetId;
    case 'video': return !!p.videoDoc?.videoAssetId;
    case 'gif': return !!p.gifDoc?.frames.length;
    case 'pdf': return !!p.pdfDoc?.pages.length;
    case 'text': case 'sheet': return !!p.textAssetId;
  }
}

/** An asset as the File every converter and editor takes. */
export const assetFile = (a: AssetRec): File => new File([a.blob], a.name, { type: a.blob.type });
export const assetLike = (a: AssetRec): FileLike => ({ name: a.name, kind: a.kind, mime: a.blob.type });
