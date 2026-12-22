import type { PdfNote, Watermark } from './pdf';
import type { PageNumbers, SqueezeLevel } from './pdfTools';

/** A clip on the mixer timeline, referencing an asset by id. */
export interface Clip {
  id: string;
  assetId: string;
  /** timeline position, seconds */
  start: number;
  /** trim offset inside the source asset, seconds */
  offset: number;
  /** seconds */
  duration: number;
  gain: number;
}

export interface Track {
  id: string;
  name: string;
  gain: number;
  muted: boolean;
  solo: boolean;
  clips: Clip[];
}

export interface MixerDoc {
  tracks: Track[];
}

/** Project type is chosen at creation and never changes. */
export type ProjectType = 'audio' | 'image' | 'gif' | 'video' | 'pdf' | 'text' | 'sheet';

/** Image projects: persisted non-destructive object layers over a base asset. */
export interface ImageDoc {
  baseAssetId: string | null;
  /** legacy flat object list (pre-layers) — migrated on load */
  objects: unknown[];
  /** serialized ImageEditor layer stack */
  layers?: unknown[];
  /** bottom background layer colour; null = transparent */
  bg?: string | null;
}

/** Video projects: one video + a full audio mixer, aligned to the trimmed start. */
export interface VideoDoc {
  videoAssetId: string | null;
  trimStart: number;
  trimEnd: number;
  mixer: MixerDoc;
}

/**
 * A file that was put into a project and is waiting to be used: a PDF for its pages, a sound for a
 * track, a picture for a layer. Every way in (import, drop, paste, "open as project", an upgraded
 * old record) only adds to this list; the open workspace works through it from the front.
 */
export interface InboxItem {
  /** asset id */
  asset: string;
  /** audio/video: the part to use, in seconds (a trim set on the home page) */
  trim?: [start: number, end: number];
  /** audio: its volume, 1 = unchanged */
  gain?: number;
  /** pdf: insert at this page index; absent = after the last page */
  at?: number;
}

/** Where a page of a PDF project comes from. Pictures the editor made itself have no asset: they are data URLs. */
export type PdfDocSource =
  | { kind: 'pdf'; asset: string; index: number }
  | { kind: 'image'; asset: string }
  | { kind: 'image'; data: string }
  | { kind: 'blank' };

export interface PdfDocPage {
  src: PdfDocSource;
  intrinsic: number;
  rotate: number;
  flipH: boolean;
  flipV: boolean;
  w: number;
  h: number;
  notes: PdfNote[];
  watermark: boolean;
  /** drawing on top of the page: a PNG data URL in page user space */
  overlay?: string;
}

/** What the PDF export dialog remembers. Passwords and "encrypt" are NEVER stored (invariant 25). */
export interface PdfDocExport {
  split: boolean;
  title: string;
  author: string;
  numbers: boolean;
  pn: PageNumbers;
  squeeze: 'off' | SqueezeLevel;
}

/** PDF projects: the page list. The source files stay untouched in the project's assets. */
export interface PdfDoc {
  pages: PdfDocPage[];
  wm: Omit<Watermark, 'image'> & { image: string | null };
  xo: PdfDocExport;
  /** small picture of the first page, for the project card */
  cover?: string;
}

export interface GifCaption {
  id: number;
  text: string;
  size: number;
  color: string;
  /** relative position 0..1 */
  x: number;
  y: number;
  /** 0-based inclusive frame range */
  from: number;
  to: number;
}

/** GIF projects: which frame of which asset, how long each stays, captions and playback. */
export interface GifDoc {
  w: number;
  h: number;
  frames: { asset: string; index: number; delay: number }[];
  caps: GifCaption[];
  range: [number, number];
  speed: number;
  reverse: boolean;
  boomerang: boolean;
  outFmt: 'gif' | 'apng';
  flatten: boolean;
  matte: string;
}

export interface ProjectRec {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  /** absent on legacy records — treat as 'audio' */
  type?: ProjectType;
  mixer: MixerDoc;
  imageDoc?: ImageDoc;
  videoDoc?: VideoDoc;
  gifDoc?: GifDoc | null;
  pdfDoc?: PdfDoc | null;
  /** text and sheet projects: the asset the editor writes its changes back to */
  textAssetId?: string | null;
  /** files waiting to be used, in order (see InboxItem) */
  inbox?: InboxItem[];
  /** true until the user names it: the first file put in gives it its name */
  autoNamed?: boolean;
  /** format of the download button, once the user picked one */
  outFormat?: string;
  /** when it was moved to the trash; absent = a live project */
  deletedAt?: number;
  /** when it was last exported as a ZIP — a backup is current while this is not older than `updatedAt` */
  exportedAt?: number;
}

/** Days a deleted project waits in the trash before it is removed for good. */
export const TRASH_DAYS = 30;
const DAY_MS = 86_400_000;

export const isTrashed = (p: ProjectRec): boolean => p.deletedAt != null;
/** Whole days left before a trashed project is removed (0 = due now). */
export const trashDaysLeft = (p: ProjectRec, now: number): number =>
  Math.max(0, Math.ceil(((p.deletedAt ?? now) + TRASH_DAYS * DAY_MS - now) / DAY_MS));
export const trashExpired = (p: ProjectRec, now: number): boolean => isTrashed(p) && trashDaysLeft(p, now) === 0;

/** never exported · exported, then changed · the export is still the latest state */
export type BackupState = 'never' | 'stale' | 'fresh';
export function backupState(p: ProjectRec): BackupState {
  if (p.exportedAt == null) return 'never';
  return p.exportedAt >= p.updatedAt ? 'fresh' : 'stale';
}

export interface AssetRec {
  id: string;
  projectId: string;
  name: string;
  /** 'image' | 'audio' | 'video' | 'pdf' | 'doc' */
  kind: string;
  blob: Blob;
  addedAt: number;
}

export const emptyMixer = (): MixerDoc => ({ tracks: [] });

export const emptyImageDoc = (): ImageDoc => ({ baseAssetId: null, objects: [] });

export const emptyVideoDoc = (): VideoDoc => ({
  videoAssetId: null,
  trimStart: 0,
  trimEnd: 0,
  mixer: emptyMixer(),
});

export const uid = (): string =>
  `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

/** A project with nothing in it yet. */
export function emptyProject(type: ProjectType, name: string, now = Date.now()): ProjectRec {
  return {
    id: uid(), name, type, createdAt: now, updatedAt: now, mixer: emptyMixer(),
    ...(type === 'image' ? { imageDoc: emptyImageDoc() } : {}),
    ...(type === 'video' ? { videoDoc: emptyVideoDoc() } : {}),
  };
}

/** What the workspace asks of the editor that is open in a project. */
export interface EditorHandle {
  /** the finished work as one file (PNG, GIF, PDF …); null = nothing to export. `format`: what it is for */
  render: (onProgress: (p: number) => void, format: string) => Promise<File | null>;
  /** the editor has its own export dialog for its native format (PDF: split, page numbers, password) */
  openExport?: () => void;
  /** hands over a change that is still being prepared (a drawing being encoded) */
  settled?: () => Promise<void>;
}
/** Filled in by the mounted editor, read by the workspace's download button. */
export type EditorHandleRef = { current: EditorHandle | null };

/** How a project editor gets its document and files, and hands back every change. */
export interface ProjectBinding<Doc> {
  doc: Doc | null;
  asset: (id: string) => AssetRec | undefined;
  /** files waiting to go in, oldest first; the editor hands their items back in `onDoc` */
  queue: readonly { item: InboxItem; rec: AssetRec }[];
  /** the changed document, plus the queued files it has dealt with */
  onDoc: (doc: Doc, placed: readonly InboxItem[]) => void;
  /** files picked with the editor's own "add" button: they go through the project like any other */
  onAddFiles: (files: File[], at?: number) => void;
  /** one-line message to the user */
  say: (msg: string) => void;
}
