import { detectKind, DOC_OUTPUTS, docTypeOf, EXTENSIONS, extOf, isTextDoc, outputsFor, SAME_FORMAT, type Kind } from './formats';
import type { AssetRec, GifDoc, ProjectRec, ProjectType } from './studioTypes';

/**
 * Which files go into which project, and what comes out. The one table behind "open as project",
 * importing, dropping and the download button — nothing else decides whether a project takes a file.
 */

/** What is known about a file before opening it. */
export interface FileLike { name: string; kind: string; mime?: string }

/** File kinds as projects see them: animations are not stills, a Word file is not plain text. */
export type FileClass = 'image' | 'anim' | 'audio' | 'video' | 'pdf' | 'text' | 'rich' | 'sheet';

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

/**
 * Per project type, every file it takes: what is done with it, and what it becomes there (the
 * `becomes_*` string an empty project shows). A class that is not listed does not fit.
 */
const ACCEPTS: Record<ProjectType, Partial<Record<FileClass, { use: FileUse; becomes: string }>>> = {
  audio: { audio: { use: 'as-is', becomes: 'track' }, video: { use: 'as-is', becomes: 'sound' } },
  image: { image: { use: 'as-is', becomes: 'layer' }, anim: { use: 'as-is', becomes: 'still' }, video: { use: 'frames', becomes: 'moment' } },
  gif: { image: { use: 'as-is', becomes: 'frame' }, anim: { use: 'as-is', becomes: 'frames' }, video: { use: 'frames', becomes: 'clip' } },
  video: { video: { use: 'as-is', becomes: 'film' }, audio: { use: 'as-is', becomes: 'score' }, anim: { use: { to: 'mp4' }, becomes: 'toFilm' } },
  pdf: {
    pdf: { use: 'as-is', becomes: 'pages' },
    image: { use: 'as-is', becomes: 'page' }, anim: { use: 'as-is', becomes: 'page' },
    text: { use: { to: 'pdf' }, becomes: 'layout' }, rich: { use: { to: 'pdf' }, becomes: 'layout' }, sheet: { use: { to: 'pdf' }, becomes: 'layout' },
  },
  text: { text: { use: 'as-is', becomes: 'edit' }, rich: { use: { to: 'md' }, becomes: 'toText' } },
  sheet: { sheet: { use: 'as-is', becomes: 'cells' } },
};

/** How a project of this type uses the file; null = it has no use for it. */
export function useIn(type: ProjectType, f: FileLike): FileUse | null {
  const c = classOf(f);
  return (c && ACCEPTS[type][c]?.use) ?? null;
}

// ---------- saying it: what fits, before anyone tries ----------

/** Every file class, in the order the app lists them (their names: `cls_*`). */
const CLASSES: readonly FileClass[] = ['pdf', 'image', 'anim', 'video', 'audio', 'text', 'rich', 'sheet'];

/** What fits into a project: one entry per thing files become there, with the classes that become it. */
export function takenBy(type: ProjectType): { becomes: string; classes: FileClass[] }[] {
  const rows = new Map<string, FileClass[]>();
  for (const [c, { becomes }] of Object.entries(ACCEPTS[type]) as [FileClass, { becomes: string }][]) {
    rows.set(becomes, [...(rows.get(becomes) ?? []), c]);
  }
  return [...rows].map(([becomes, classes]) => ({ becomes, classes }));
}

/** The classes a project has no use for. */
export const notTakenBy = (type: ProjectType): FileClass[] => CLASSES.filter((c) => !ACCEPTS[type][c]);

/** The formats of a class under their usual names (JPG, not also JPEG). */
export function formatsOf(cls: FileClass): string[] {
  const all = (Object.entries(EXTENSIONS) as [Kind, readonly string[]][])
    .flatMap(([kind, exts]) => exts.filter((e) => classOf({ name: `x.${e}`, kind }) === cls));
  return [...new Set(all.map((e) => SAME_FORMAT[e] ?? e))];
}

/**
 * May files being dragged over a project go in? A browser tells only their MIME types until they are
 * dropped, and for some not even that: only when every one is known not to fit is the answer no.
 */
export function mayFit(type: ProjectType, mimes: readonly string[]): boolean {
  return !mimes.length || mimes.some((mime) => {
    const kind = detectKind({ name: '', type: mime });
    return !kind || useIn(type, { name: '', kind, mime }) !== null;
  });
}

/** `accept` for the file pickers of a project: only what it has a use for. */
export const acceptFor = (type: ProjectType): string =>
  (Object.entries(EXTENSIONS) as [Kind, readonly string[]][])
    .flatMap(([kind, exts]) => exts.filter((e) => useIn(type, { name: `x.${e}`, kind })).map((e) => `.${e}`))
    .join(',');

/** The project one file starts. */
export const STARTS: Readonly<Record<FileClass, ProjectType>> = {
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

/** The file a text or sheet project makes when it starts from nothing. */
export const BLANK_EXT: Partial<Record<ProjectType, string>> = { text: 'md', sheet: 'csv' };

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

/** How each file of a PDF project is marked in the list and under its pages, by asset id. */
export type FileMarks = Readonly<Record<string, { letter: string; color: string; name: string }>>;

/** A, B, … Z, AA: the letter of a PDF project's nth file, on its row and under each of its pages. */
export function fileLetter(n: number): string {
  const last = String.fromCharCode(65 + (n % 26));
  return n < 26 ? last : fileLetter(Math.floor(n / 26) - 1) + last;
}
