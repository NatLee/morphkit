import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '../i18n';
import { encodeAPNG } from '../lib/animImage';
import { decodeAssetBuffer, dropAssetBuffer, mixDuration, renderMixWav } from '../lib/audioEngine';
import { convertFile, type Converted, type ConvertContext } from '../lib/convertFile';
import { decodeImage } from '../lib/decodeImage';
import { downloadBlob, safeFileName } from '../lib/download';
import { ConvertError } from '../lib/errors';
import { muxVideo } from '../lib/ffmpegClient';
import { detectKind, formatBytes, formatLabel, lineColor, lineOfFile, outputFileName, type Kind } from '../lib/formats';
import { describeKey } from '../lib/formatMap';
import { deleteAsset, listAssets, putAsset, storeProject } from '../lib/idb';
import { extractMeta } from '../lib/metadata';
import { soundClip, withSound } from '../lib/mixDoc';
import type { OcrConsent } from '../lib/ocr';
import { assetsUsedBy, projectFromFiles, withoutAsset } from '../lib/projectDoc';
import { acceptFor, assetFile, assetLike, BLANK_EXT, downloadFormat, fileLetter, formatOf, hasResult, mayFit, projectFormats, projectNameFrom, projectTypeFor, RESULT_KIND, useIn, type FileMarks } from '../lib/projectFiles';
import { KIND_GLYPH, TYPE_META, typeOf } from '../lib/projectList';
import type { Saver, SaveState } from '../lib/saver';
import { loadSettings } from '../lib/settings';
import { emptyImageDoc, emptyVideoDoc, TRASH_DAYS, uid, type AssetRec, type EditorHandle, type ImageDoc, type InboxItem, type MixerDoc, type ProjectBinding, type ProjectRec, type VideoDoc } from '../lib/studioTypes';
import { useSplitter } from '../lib/useSplitter';
import type { Item } from '../types';
import { BlankCanvasDialog } from './BlankCanvasDialog';
import { ConfirmDialog } from './ConfirmDialog';
import { DocEditor } from './DocEditor';
import { FramePicker } from './FramePicker';
import { GifEditor } from './GifEditor';
import { ImageEditor, type Layer } from './ImageEditor';
import { InfoTip } from './InfoTip';
import { Mixer } from './Mixer';
import { MoreMenu, type MoreMenuItem } from './MoreMenu';
import { PdfEditor } from './PdfEditor';
import { SheetEditor } from './SheetEditor';
import { MisfitNotice, StartPanel, takesNames } from './StartPanel';
import { TypeGlyph } from './TypeGlyph';
import { VideoWorkspace } from './VideoWorkspace';

/* the app-mode breakpoint — MUST mirror the stacked-studio media block in
   styles.css: phones, short/landscape viewports, touch tablets */
const APP_MQ = '(max-width: 760px), (max-height: 540px), (pointer: coarse) and (max-width: 920px)';
/** How long a message at the bottom of the page stays. */
const NOTE_MS = 6000;
/** Drag data: a file of the project, dragged from the list onto the workspace. */
const ASSET_DRAG = 'application/x-morphkit-asset';
/** Size of the blank first frame of a GIF project. */
const BLANK_GIF = { w: 480, h: 360 };

const pngOf = (c: HTMLCanvasElement) => new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
const canvasOf = (w: number, h: number) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const baseName = (name: string) => name.replace(/\.[^.]+$/, '');

interface Props {
  project: ProjectRec;
  /** the project as it is right now, ahead of React's next render */
  latest: () => ProjectRec;
  /** change the project; `touch: false` = not an edit (`updatedAt` stays) */
  patch: (p: Partial<ProjectRec>, touch?: boolean) => void;
  saver: Saver;
  saveState: SaveState;
  onLeave: () => void;
  onBackup: () => void;
  onDelete: () => void;
  /** a project made from one of the files */
  onOpen: (made: ProjectRec) => void;
  /** files that do not fit here: start a project of their own with them */
  onStart: (files: File[]) => void;
  /** asks before text recognition downloads anything (App's one dialog) */
  askOcr: OcrConsent;
}

/**
 * One open project. Files come in through `addFiles` only (picked, dropped, pasted, or already in the
 * inbox when it opens); `settle` then puts them to use one after another. The editor of the project's
 * type keeps the document, every change is saved through `patch` / `saver`, and the download button
 * renders the result and hands it to the same conversions as the home page.
 */
export function ProjectWorkspace({ project, latest, patch, saver, saveState, onLeave, onBackup, onDelete, onOpen, onStart, askOcr }: Props) {
  const { t, lang } = useI18n();
  const type = typeOf(project);

  // ---- files ----
  const [assets, setAssetState] = useState<AssetRec[]>([]);
  const assetsRef = useRef<AssetRec[]>([]);
  const setAssets = (fn: (prev: AssetRec[]) => AssetRec[]) => {
    assetsRef.current = fn(assetsRef.current);
    setAssetState(assetsRef.current);
  };
  const assetById = (id?: string | null) => assetsRef.current.find((a) => a.id === id);
  const [loaded, setLoaded] = useState(false);
  /** bumped when sounds finish decoding: the waveforms redraw */
  const [bufVer, setBufVer] = useState(0);
  /** bumped to mount the editor again after a file was taken away from under it */
  const [epoch, setEpoch] = useState(0);
  const [track, setTrack] = useState<string | null>(null);

  const mixOf = (p: ProjectRec): MixerDoc => (typeOf(p) === 'video' ? (p.videoDoc ?? emptyVideoDoc()).mixer : p.mixer);

  useEffect(() => {
    let stale = false;
    void (async () => {
      const list = (await listAssets(project.id)).sort((a, b) => a.addedAt - b.addedAt);
      if (stale) return;
      setAssets(() => list);
      setLoaded(true);
      const used = new Set(mixOf(latest()).tracks.flatMap((tr) => tr.clips.map((c) => c.assetId)));
      for (const a of list.filter((x) => used.has(x.id))) {
        try { await decodeAssetBuffer(a.id, a.blob); } catch { /* the clip stays silent */ }
      }
      if (!stale) setBufVer((v) => v + 1);
    })();
    return () => { stale = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id]);

  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  // ---- messages and jobs ----
  const [note, setNote] = useState('');
  const noteTimer = useRef(0);
  const say = (msg: string) => {
    setNote(msg);
    window.clearTimeout(noteTimer.current);
    noteTimer.current = window.setTimeout(() => setNote(''), NOTE_MS);
  };
  useEffect(() => () => window.clearTimeout(noteTimer.current), []);

  /** the one long job at a time: a conversion or the download */
  const [job, setJob] = useState<{ label: string; progress: number; engine?: string } | null>(null);
  const progress = (p: number) => setJob((j) => j && { label: j.label, progress: Math.min(1, Math.max(0, p)) });
  /** the converter engine is fetched once per browser: say so, or the bar looks stuck */
  const onEngineDownload = (got: number, total: number) =>
    setJob((j) => j && { ...j, engine: t('jobEngine', { got: formatBytes(got), total: formatBytes(total) }), progress: total ? got / total : 0 });
  const context = (more: Partial<ConvertContext> = {}): ConvertContext => {
    const settings = loadSettings();
    return {
      settings, quality: settings.defaultQuality, lang, askOcr, onProgress: progress, onEngineDownload,
      ...more,
    };
  };

  // ---- files coming in ----
  const newAsset = (file: File, kind: string, addedAt = Date.now()): AssetRec =>
    ({ id: uid(), projectId: project.id, name: file.name, kind, blob: file, addedAt });

  const store = async (rec: AssetRec): Promise<boolean> => {
    try {
      await putAsset(rec);
      return true;
    } catch (e) {
      console.error(`Could not store ${rec.name}`, e);
      say(t('saveFailedHint'));
      return false;
    }
  };

  /** files somebody tried to put in that this project has no use for: they are not kept, the notice offers another project */
  const [misfits, setMisfits] = useState<File[]>([]);
  /** Every way in: the files are stored, then wait in the inbox for `settle` or the editor. */
  const addFiles = async (files: readonly File[], at?: number) => {
    const detected = files.flatMap((file) => { const kind = detectKind(file); return kind ? [{ file, kind }] : []; });
    const unknown = files.filter((f) => !detected.some((k) => k.file === f));
    if (unknown.length) say(t('unsupported', { names: unknown.map((f) => f.name).join(', ') }));
    const fits = ({ file, kind }: { file: File; kind: string }) => useIn(type, { name: file.name, kind, mime: file.type }) !== null;
    const known = detected.filter(fits);
    setMisfits(detected.filter((d) => !fits(d)).map((d) => d.file));
    const now = Date.now();
    const added: AssetRec[] = [];
    for (const [i, { file, kind }] of known.entries()) {
      const rec = newAsset(file, kind, now + i); // the order they were given in
      if (await store(rec)) added.push(rec);
    }
    if (!added.length) return;
    setAssets((prev) => [...prev, ...added]);
    const p = latest();
    const name = p.autoNamed ? projectNameFrom(added[0].name) : '';
    patch({
      inbox: [...(p.inbox ?? []), ...added.map((a): InboxItem => ({ asset: a.id, ...(at != null ? { at } : {}) }))],
      ...(name ? { name, autoNamed: false } : {}),
    });
  };
  const queueAsset = (a: AssetRec) => patch({ inbox: [...(latest().inbox ?? []), { asset: a.id }] });

  const drop = (done: readonly InboxItem[], more: Partial<ProjectRec> = {}) =>
    patch({ inbox: (latest().inbox ?? []).filter((i) => !done.includes(i)), ...more });

  /** Put a file made from the first waiting one (converted, or frames of a film) in its place. */
  const replaceHead = async (head: InboxItem, file: File, kind: string): Promise<AssetRec | null> => {
    if (!alive.current) return null; // the project was left: the file still waits, and is done next time
    const rec = newAsset(file, kind);
    if (!(await store(rec))) { drop([head]); return null; }
    setAssets((prev) => [...prev, rec]);
    patch({ inbox: (latest().inbox ?? []).map((i) => (i === head ? { ...i, asset: rec.id } : i)) });
    return rec;
  };

  /** files made by a conversion here: one that still cannot be opened is not converted again */
  const converted = useRef(new Set<string>());
  const convertHead = async (head: InboxItem, rec: AssetRec, to: string) => {
    setJob({ label: t('jobConverting', { name: rec.name, format: formatLabel(to) }), progress: 0 });
    try {
      const { blob } = await convertFile(assetFile(rec), rec.kind as Kind, to, context());
      const file = new File([blob], outputFileName(rec.name, to), { type: blob.type });
      const made = await replaceHead(head, file, detectKind(file) ?? rec.kind);
      if (made) converted.current.add(made.id);
    } catch (e) {
      failed(rec.name, e);
      drop([head]);
    } finally {
      setJob(null);
    }
  };
  const failed = (name: string, e: unknown) => {
    if (e instanceof ConvertError) { say(t(e.key)); return; }
    console.error(`Project: ${name}`, e);
    say(t('fileUnreadable', { name }));
  };

  /** A sound becomes a clip on the timeline (a film's own sound too). Throws when it cannot be decoded. */
  const placeSound = async (rec: AssetRec, opts: { trim?: [number, number]; gain?: number; at?: number; name?: string } = {}): Promise<Partial<ProjectRec>> => {
    const buf = await decodeAssetBuffer(rec.id, rec.blob);
    setBufVer((v) => v + 1);
    const { mixer, trackId } = withSound(mixOf(latest()), opts.name ?? rec.name, soundClip(rec.id, buf.duration, opts), track);
    setTrack(trackId);
    return type === 'video' ? { videoDoc: { ...(latest().videoDoc ?? emptyVideoDoc()), mixer } } : { mixer };
  };

  const [framePick, setFramePick] = useState<{ head: InboxItem; rec: AssetRec } | null>(null);
  const settling = useRef(false);
  /** bumped when a file is dealt with: on to the next */
  const [turn, setTurn] = useState(0);
  const inbox = project.inbox;
  /**
   * Put the first waiting file to use. PDF pages, GIF frames and picture layers are placed by the open
   * editor (it knows the document); everything else happens here. Each step changes the inbox, which
   * brings the next one on.
   */
  const settle = async () => {
    const head = latest().inbox?.[0];
    if (!head || settling.current || framePick || job) return;
    const rec = assetById(head.asset);
    if (!rec) { drop([head]); return; }
    const use = useIn(type, assetLike(rec));
    if (!use) { drop([head]); say(t('fileNoUse', { name: rec.name, type: t(TYPE_META[type].labelKey) })); return; }
    if (use === 'frames') { setFramePick({ head, rec }); return; }
    settling.current = true;
    try {
      if (use !== 'as-is') { await convertHead(head, rec, use.to); return; }
      const p = latest();
      if (type === 'video' && rec.kind === 'video') {
        if (assetById(p.videoDoc?.videoAssetId)) { drop([head]); say(t('videoExtra', { name: rec.name })); return; }
        // a film the browser cannot show is turned into MP4 first
        const meta = await extractMeta(assetFile(rec), 'video');
        if (!meta.width) {
          if (converted.current.has(rec.id)) { drop([head]); say(t('fileUnreadable', { name: rec.name })); } else await convertHead(head, rec, 'mp4');
          return;
        }
        const [trimStart, trimEnd] = head.trim ?? [0, meta.duration ?? 0];
        drop([head], { videoDoc: { ...(p.videoDoc ?? emptyVideoDoc()), videoAssetId: rec.id, trimStart, trimEnd } });
      } else if (type === 'audio' || type === 'video') {
        try {
          const placed = await placeSound(rec, head);
          drop([head], placed);
        } catch (e) {
          if (converted.current.has(rec.id)) { drop([head]); failed(rec.name, e); } else await convertHead(head, rec, 'wav');
        }
      } else if (type === 'image' && !assetById(p.imageDoc?.baseAssetId)) {
        try {
          (await decodeImage(rec.blob)).close();
          drop([head], { imageDoc: { ...emptyImageDoc(), baseAssetId: rec.id } });
        } catch (e) { drop([head]); failed(rec.name, e); }
      } else if (type === 'text' || type === 'sheet') {
        if (assetById(p.textAssetId)) { drop([head]); say(t('docExtra', { name: rec.name })); }
        else drop([head], { textAssetId: rec.id });
      }
    } finally {
      settling.current = false;
      if (latest().inbox?.[0] !== head) setTurn((v) => v + 1);
    }
  };
  useEffect(() => {
    if (loaded) void settle();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, inbox, framePick, job, turn]);

  const onFrames = async (frames: { img: ImageData; delay: number }[]) => {
    if (!framePick) return;
    const { head, rec } = framePick;
    if (type === 'image') {
      const { img } = frames[0];
      const c = canvasOf(img.width, img.height);
      c.getContext('2d')!.putImageData(img, 0, 0);
      const png = await pngOf(c);
      if (png) await replaceHead(head, new File([png], `${baseName(rec.name)}_frame.png`, { type: png.type }), 'image');
    } else {
      const { width, height } = frames[0].img;
      const apng = encodeAPNG({ width, height, frames });
      await replaceHead(head, new File([apng], `${baseName(rec.name)}_clip.apng`, { type: apng.type }), 'image');
    }
    setFramePick(null);
  };

  // ---- pasted files ----
  const addFilesRef = useRef(addFiles);
  addFilesRef.current = addFiles;
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (document.querySelector('.editor-overlay')) return; // a dialog is open: not meant for the project
      const files = [...(e.clipboardData?.items ?? [])].flatMap((it) => (it.kind === 'file' ? it.getAsFile() ?? [] : []));
      if (files.length) { e.preventDefault(); void addFilesRef.current(files); }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

  // ---- editing files in place (text, sheets, the picture under the layers) ----
  const rewrite = (id: string, make: () => Promise<File | Blob>) =>
    saver.schedule(`a:${id}`, async () => {
      const a = assetById(id);
      if (!a) return; // removed meanwhile
      const made = await make();
      const rec: AssetRec = { ...a, blob: made, name: made instanceof File ? made.name : a.name };
      await putAsset(rec);
      setAssets((prev) => prev.map((x) => (x.id === id ? rec : x)));
    });

  /** Open another document: what was typed in the one before is written first. */
  const openDocument = async (a: AssetRec) => {
    await saver.flush();
    patch({ textAssetId: a.id });
  };

  // ---- starting from nothing ----
  const [blankOpen, setBlankOpen] = useState(false);
  const addBlank = async (file: File, kind: string): Promise<AssetRec | null> => {
    const rec = newAsset(file, kind);
    if (!(await store(rec))) return null;
    setAssets((prev) => [...prev, rec]);
    return rec;
  };
  const blankCanvas = async (w: number, h: number) => {
    setBlankOpen(false);
    // see-through on purpose: the white is the background layer, whose colour can still be changed
    const png = await pngOf(canvasOf(w, h));
    const rec = png && await addBlank(new File([png], `canvas_${w}x${h}.png`, { type: png.type }), 'image');
    if (rec) patch({ imageDoc: { ...emptyImageDoc(), baseAssetId: rec.id, bg: '#ffffff' } });
  };
  const blankGif = async () => {
    const c = canvasOf(BLANK_GIF.w, BLANK_GIF.h);
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, c.width, c.height);
    const png = await pngOf(c);
    const rec = png && await addBlank(new File([png], 'blank.png', { type: png.type }), 'image');
    if (rec) queueAsset(rec);
  };
  const blankDoc = async () => {
    const ext = BLANK_EXT[type];
    const file = new File([''], `${safeFileName(latest().autoNamed ? '' : latest().name, 'untitled')}.${ext}`, { type: type === 'sheet' ? 'text/csv' : 'text/markdown' });
    const rec = await addBlank(file, 'doc');
    if (rec) patch({ textAssetId: rec.id });
  };

  // ---- the document of each type ----
  const patchVideo = (fn: (d: VideoDoc) => VideoDoc) => patch({ videoDoc: fn(latest().videoDoc ?? emptyVideoDoc()) });
  const patchImage = (d: Partial<ImageDoc>) => patch({ imageDoc: { ...(latest().imageDoc ?? emptyImageDoc()), objects: [], ...d } });
  const setMix = (mixer: MixerDoc) => (type === 'video' ? patchVideo((d) => ({ ...d, mixer })) : patch({ mixer }));

  const handle = useRef<EditorHandle | null>(null);
  const ready = (id?: string | null) => (loaded ? assets.find((a) => a.id === id) ?? null : null);
  const base = type === 'image' ? ready(project.imageDoc?.baseAssetId) : null;
  const doc = type === 'text' || type === 'sheet' ? ready(project.textAssetId) : null;
  const video = type === 'video' ? ready(project.videoDoc?.videoAssetId) : null;
  // The file the editor was opened on. It writes that file itself, so a new blob under the same id
  // must NOT reload it: only another file, or `epoch`, does.
  const opened = base ?? doc;
  const item = useMemo<Item | null>(
    () => opened && { id: opened.id, file: assetFile(opened), kind: opened.kind as Kind, target: 'png', quality: 1, status: 'ready', progress: 0 },
    [opened?.id, epoch], // eslint-disable-line react-hooks/exhaustive-deps
  );

  /** the files the open PDF / GIF editor may take now: everything up to the first that needs work */
  const queue = useMemo(() => {
    const out: { item: InboxItem; rec: AssetRec }[] = [];
    for (const i of inbox ?? []) {
      const rec = assets.find((a) => a.id === i.asset);
      if (!rec || useIn(type, assetLike(rec)) !== 'as-is') break;
      out.push({ item: i, rec });
    }
    return out;
  }, [inbox, assets, type]);
  const binding = <Doc,>(current: Doc | null, save: (d: Doc) => Partial<ProjectRec>): ProjectBinding<Doc> => ({
    doc: current, asset: assetById, queue, say,
    onDoc: (d, placed) => (placed.length ? drop(placed, save(d)) : patch(save(d))),
    onAddFiles: (files, at) => void addFiles(files, at),
  });

  const onRecorded = async (blob: Blob, at: number) => {
    const rec = newAsset(new File([blob], `rec_${new Date().toTimeString().slice(0, 8).replace(/:/g, '')}.webm`, { type: blob.type }), 'audio');
    if (!(await store(rec))) return;
    setAssets((prev) => [...prev, rec]);
    try { patch(await placeSound(rec, { at })); } catch (e) { failed(rec.name, e); }
  };
  const onAudioExtracted = async (wav: Blob, from: string) => {
    const rec = newAsset(new File([wav], `${baseName(from)}_audio.wav`, { type: wav.type }), 'audio');
    if (!(await store(rec))) return;
    setAssets((prev) => [...prev, rec]);
    patch(await placeSound(rec, { name: t('srcAudioTrack') }));
  };

  // ---- taking the result out ----
  const formats = useMemo(() => projectFormats(type, doc ?? undefined), [type, doc?.name]); // eslint-disable-line react-hooks/exhaustive-deps
  const format = downloadFormat(project, formats);
  const canDownload = loaded && hasResult(project) && !!format && !job;

  /** The finished work in the project's own format. */
  const renderResult = async (wanted: string): Promise<File | null> => {
    const p = latest();
    if (type === 'audio') return new File([await renderMixWav(p.mixer)], 'mix.wav', { type: 'audio/wav' });
    if (type === 'video') {
      const d = p.videoDoc!;
      const wav = await renderMixWav(d.mixer);
      const settings = loadSettings();
      const mp4 = await muxVideo(assetFile(assetById(d.videoAssetId)!), wav, d.trimStart, d.trimEnd, settings, progress, onEngineDownload);
      return new File([mp4], 'video.mp4', { type: mp4.type });
    }
    if (type === 'text' || type === 'sheet') {
      await saver.flush(); // the last words typed
      const a = assetById(p.textAssetId);
      return a ? assetFile(a) : null;
    }
    return handle.current?.render(progress, wanted) ?? null;
  };

  const download = async (wanted: string) => {
    if (job) return;
    if (wanted !== latest().outFormat) patch({ outFormat: wanted }, false);
    // a PDF has choices of its own on the way out (split, page numbers, password)
    if (type === 'pdf' && wanted === 'pdf' && handle.current?.openExport) { handle.current.openExport(); return; }
    setJob({ label: t('jobExporting', { format: formatLabel(wanted) }), progress: 0 });
    try {
      const p = latest();
      let out: Converted | null = null;
      if (type === 'video' && !mixDuration(p.videoDoc!.mixer)) {
        // no tracks: the film keeps its own sound, one conversion like on the home page
        const { trimStart, trimEnd, videoAssetId } = p.videoDoc!;
        const film = assetFile(assetById(videoAssetId)!);
        out = await convertFile(film, 'video', wanted, context(trimEnd > trimStart ? { edit: { trimStart, trimEnd }, duration: trimEnd } : {}));
      } else {
        const made = await renderResult(wanted);
        if (made) {
          out = formatOf(made.name) === formatOf(`x.${wanted}`)
            ? { blob: made, multi: false }
            : await convertFile(made, RESULT_KIND[type], wanted, context());
        }
      }
      if (out) downloadBlob(out.blob, outputFileName(`${safeFileName(p.name, 'project')}.x`, out.multi ? 'zip' : wanted));
      else say(t('nothingToExport'));
    } catch (e) {
      if (!(e instanceof ConvertError)) console.error(`Export failed: ${wanted}`, e);
      say(t(e instanceof ConvertError ? e.key : 'exportFailed'));
    } finally {
      setJob(null);
    }
  };

  // ---- one file of the project ----
  const [removing, setRemoving] = useState<AssetRec | null>(null);
  const removeAsset = async (a: AssetRec) => {
    await saver.flush();
    const used = assetsUsedBy(latest(), assetsRef.current).has(a.id);
    patch(withoutAsset(latest(), a.id));
    setAssets((prev) => prev.filter((x) => x.id !== a.id));
    if (used) setEpoch((v) => v + 1);
    dropAssetBuffer(a.id);
    await deleteAsset(a.id);
  };
  const spinOff = async (a: AssetRec) => {
    const own = projectTypeFor(assetLike(a));
    if (own) onOpen(await storeProject(projectFromFiles([{ file: assetFile(a) }], own, t('projectUntitled'))));
  };

  const used = useMemo(() => assetsUsedBy(project, assets), [project, assets]);
  /** What a click on a file does here; null = nothing (it is open already, or of no use). */
  const actionFor = (a: AssetRec): { label: string; run: () => void } | null => {
    if (!useIn(type, assetLike(a)) || inbox?.some((i) => i.asset === a.id)) return null;
    if (type === 'text' || type === 'sheet') return a.id === doc?.id ? null : { label: t('fileOpen'), run: () => void openDocument(a) };
    if (type === 'video' && a.kind === 'video' && video) {
      return a.id === video.id ? null : { label: t('fileSwapVideo'), run: () => { patchVideo((d) => ({ ...d, videoAssetId: null })); queueAsset(a); } };
    }
    return { label: t('fileUse'), run: () => queueAsset(a) };
  };
  const menuFor = (a: AssetRec): MoreMenuItem[] => [
    { key: 'get', label: t('fileDownload'), hint: t('fileDownloadHint'), onSelect: () => downloadBlob(a.blob, a.name) },
    ...(type === 'image' && a.kind === 'image' && base && a.id !== base.id
      ? [{ key: 'base', label: t('fileAsBase'), hint: t('fileAsBaseHint'), onSelect: () => patchImage({ baseAssetId: a.id }) }] : []),
    ...(type === 'video' && a.kind === 'video'
      ? [{ key: 'sound', label: t('fileSoundOnly'), hint: t('fileSoundOnlyHint'), onSelect: () => void placeSound(a).then((p) => patch(p), (e) => failed(a.name, e)) }] : []),
    ...(projectTypeFor(assetLike(a)) ? [{ key: 'spin', label: t('newFromAsset'), hint: t('newFromAssetHint'), onSelect: () => void spinOff(a) }] : []),
    { key: 'remove', label: t('fileRemove'), hint: t('fileRemoveHint'), onSelect: () => setRemoving(a) },
  ];

  // ---- layout ----
  // phones open a project in focus mode: the work owns the screen, the files are a sheet behind a button
  const [small] = useState(() => window.matchMedia(APP_MQ).matches);
  const [focus, setFocus] = useState(small);
  const [assetsOpen, setAssetsOpen] = useState(!small);
  const split = useSplitter('morphkit-stw', 290, 220, 460);
  const [hot, setHot] = useState(false);
  /** files are being dragged over the project: do they fit? */
  const [drag, setDrag] = useState<'fits' | 'misfit' | null>(null);
  const names = Object.fromEntries(assets.map((a) => [a.id, a.name]));
  // a PDF is put together from several files: a letter ties each page to its file
  const marks: FileMarks | undefined = type === 'pdf'
    ? Object.fromEntries(assets.map((a, n) => [a.id, { letter: fileLetter(n), color: lineColor(lineOfFile(a.name, a.kind as Kind)), name: a.name }]))
    : undefined;
  const picker = useRef<HTMLInputElement>(null);

  const start = (children?: ReactNode, brief = false) => <StartPanel type={type} brief={brief} onFiles={(f) => void addFiles(f)}>{children}</StartPanel>;
  const waiting = loaded && !!inbox?.length;
  const view = (): ReactNode => {
    if (!loaded) return <p className="pdf-status"><span className="spinner" /> {t('processing')}</p>;
    const mixer = { onRecorded, bufVer, names, activeTrackId: track, onActiveTrack: setTrack };
    switch (type) {
      case 'audio':
        return <Mixer doc={project.mixer} onChange={setMix} {...mixer} empty={!waiting && start(<span className="start-hint">{t('startRecord')}</span>)} />;
      case 'video':
        if (!video && !project.videoDoc?.mixer.tracks.length && !waiting) return start();
        return (
          <VideoWorkspace videoAsset={video} doc={project.videoDoc ?? emptyVideoDoc()} onDoc={patchVideo} onAudioExtracted={onAudioExtracted} {...mixer}
            empty={waiting ? null : start(null, true)} emptyMix={<p className="start-hint vw-emptymix">{t('emptyVideoMix')}</p>} />
        );
      case 'image':
        if (!base || !item) return waiting ? null : start(<button className="btn btn-ghost" onClick={() => setBlankOpen(true)}>{t('blankCanvas')}</button>);
        return (
          <ImageEditor
            inline
            key={`${base.id}-${epoch}`}
            item={item}
            handle={handle}
            initialLayers={(project.imageDoc?.layers ?? []) as Layer[]}
            bg={project.imageDoc?.bg ?? null}
            onLayersChange={(layers) => patchImage({ layers })}
            onBgChange={(bg) => patchImage({ bg })}
            onBaseChange={(blob) => { rewrite(base.id, async () => blob); patch({}); }}
            incoming={queue[0] ?? null}
            onPlaced={(i, ok) => { if (!ok) say(t('fileUnreadable', { name: names[i.asset] ?? '' })); drop([i]); }}
          />
        );
      case 'gif':
        if (!project.gifDoc?.frames.length && !waiting) return start(<button className="btn btn-ghost" onClick={() => void blankGif()}>{t('blankGif')}</button>);
        return <GifEditor key={epoch} handle={handle} project={binding(project.gifDoc ?? null, (gifDoc) => ({ gifDoc }))} />;
      case 'pdf':
        if (!project.pdfDoc?.pages.length && !waiting) return start();
        return (
          <PdfEditor key={epoch} handle={handle} name={safeFileName(project.name, 'project')} marks={marks}
            project={binding(project.pdfDoc ?? null, (pdfDoc) => ({ pdfDoc }))} onSave={(f) => downloadBlob(f, f.name)} />
        );
      case 'text': case 'sheet': {
        if (!doc || !item) return waiting ? null : start(<button className="btn btn-ghost" onClick={() => void blankDoc()}>{t(type === 'sheet' ? 'blankSheet' : 'blankNote')}</button>);
        const Editor = type === 'sheet' ? SheetEditor : DocEditor;
        return <Editor inline key={`${doc.id}-${epoch}`} item={item} onEdit={(make) => { rewrite(doc.id, make); patch({}); }} />;
      }
    }
  };

  const leave = async () => {
    await handle.current?.settled?.();
    onLeave();
  };

  return (
    // files may be dropped anywhere on the project; only its own files are dragged onto the editor
    <div
      className={`studio${focus ? ' st-focus' : ''}`}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        setDrag(mayFit(type, [...(e.dataTransfer.items ?? [])].map((i) => i.type)) ? 'fits' : 'misfit');
      }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDrag(null); }}
      onDropCapture={() => setDrag(null)}
      onDrop={(e) => {
        const files = [...e.dataTransfer.files];
        if (!files.length) return;
        e.preventDefault();
        void addFiles(files);
      }}
    >
      <div className="st-bar">
        <button className="btn btn-quiet st-back" onClick={() => void leave()} aria-label={t('backToProjects')}>
          ← <span className="st-back-txt">{t('backToProjects')}</span>
        </button>
        <span className={`k-tile st-type ut-${type}`} role="img" aria-label={t(TYPE_META[type].labelKey)} title={t(TYPE_META[type].labelKey)}><TypeGlyph type={type} size={18} /></span>
        <input className="st-name" value={project.name} aria-label={t('projectName')} onChange={(e) => patch({ name: e.target.value, autoNamed: false })} />
        {saveState === 'error'
          ? <button className="st-saved error" onClick={() => void saver.flush()} title={t('saveFailedHint')}>{t('save_error')}</button>
          : <span className={`st-saved ${saveState}`} role="status" title={t('saveHint')}>{t(`save_${saveState}`)}</span>}
        <span className="opt-spacer" />
        {/* focus mode only (CSS): the files are a sheet behind this button */}
        <button className={`st-fab${assetsOpen ? ' on' : ''}`} onClick={() => setAssetsOpen((v) => !v)} aria-label={t('assetsLabel')}>
          <svg viewBox="0 0 24 24" width="18" height="18"><path d="M4 7l8-4 8 4-8 4-8-4zM4 12l8 4 8-4M4 17l8 4 8-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /></svg>
          <span className="st-fab-n">{assets.length}</span>
        </button>
        <div className="st-download">
          <button className="btn btn-accent" disabled={!canDownload} onClick={() => void download(format)}>
            {format ? t('downloadAs', { format: formatLabel(format) }) : t('download')}
          </button>
          <MoreMenu
            label={t('downloadOther')}
            trigger={<span aria-hidden="true">▾</span>}
            triggerClass="btn btn-accent st-download-more"
            disabled={!canDownload}
            items={formats.map((f) => ({ key: f, label: formatLabel(f), hint: t(describeKey(RESULT_KIND[type], f)), current: f === format, onSelect: () => void download(f) }))}
          />
        </div>
        <span className="st-more">
          <MoreMenu
            label={t('pjMore', { name: project.name })}
            items={[
              { key: 'export', label: t('exportProject'), hint: t('pjExportHint'), onSelect: onBackup },
              { key: 'delete', label: t('deleteProject'), hint: t('pjDeleteHint', { days: String(TRASH_DAYS) }), onSelect: onDelete },
            ]}
          />
        </span>
        <button className={`btn btn-ghost btn-sm st-focus-btn${focus ? ' active' : ''}`} onClick={() => setFocus((v) => !v)} title={t('focusMode')} aria-label={t('focusMode')} aria-pressed={focus}>
          <svg viewBox="0 0 24 24" width="14" height="14"><path d={focus ? 'M9 4v5H4M15 4v5h5M20 15h-5v5M4 15h5v5' : 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5'} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
        </button>
      </div>

      {job && (
        <div className="st-job" role="status">
          <span className="spinner" aria-hidden="true" />
          <span>{job.engine ?? job.label}</span>
          <div className="fc-progress"><div className="fc-bar" style={{ width: `${Math.round(job.progress * 100)}%` }} /></div>
          <span className="fc-pct">{Math.round(job.progress * 100)}%</span>
        </div>
      )}

      {misfits.length > 0 && <MisfitNotice type={type} files={misfits} onStart={(files) => { setMisfits([]); onStart(files); }} onClose={() => setMisfits([])} />}

      <div className="st-body" style={{ '--st-assets-w': `${split.size}px` } as CSSProperties}>
        <aside className={`st-assets${assetsOpen ? '' : ' collapsed'}`}>
          <div className="st-assets-head">
            <span className="mx-label">{t('assetsLabel')} <InfoTip text={t('tipAssets')} /></span>
            <span className="asset-size">{t('filesCount', { n: String(assets.length) })} · {formatBytes(assets.reduce((s, a) => s + a.blob.size, 0))}</span>
            {/* phone-only collapse toggle (desktop always expanded — CSS) */}
            <button className="st-assets-toggle" onClick={() => setAssetsOpen((v) => !v)} aria-expanded={assetsOpen} title={t('assetsLabel')}>
              <span className={`lp-hist-chev${assetsOpen ? ' open' : ''}`} aria-hidden="true">▾</span>
            </button>
          </div>
          <button className="btn btn-ghost st-import" onClick={() => picker.current?.click()}>
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>{t('importFiles')}
          </button>
          <input ref={picker} type="file" multiple hidden accept={acceptFor(type)} onChange={(e) => { void addFiles([...(e.target.files ?? [])]); e.target.value = ''; }} />
          <p className="st-takes">{t('projectTakes', { names: takesNames(type, t) })}</p>
          <ul className="asset-list">
            {assets.map((a) => {
              const action = actionFor(a);
              const misfit = !useIn(type, assetLike(a)); // kept by an older version
              return (
                <li
                  className={`asset-row${action ? ' asset-draggable' : ''}`}
                  key={a.id}
                  draggable={!!action}
                  onDragStart={(e) => { e.dataTransfer.setData(ASSET_DRAG, a.id); e.dataTransfer.effectAllowed = 'copy'; }}
                >
                  <span className="k-tile asset-icon" style={{ '--c': lineColor(lineOfFile(a.name, a.kind as Kind)) } as CSSProperties} aria-hidden="true">
                    {marks ? marks[a.id].letter : <svg viewBox="0 0 24 24" width="16" height="16"><path d={KIND_GLYPH[a.kind] ?? KIND_GLYPH.image} fill="currentColor" fillRule="evenodd" /></svg>}
                  </span>
                  <span className="asset-text">
                    <span className="asset-name" title={a.name}>{a.name}</span>
                    <span className="asset-size">{formatBytes(a.blob.size)}{used.has(a.id) && <b className="asset-used">{t('fileInUse')}</b>}{misfit && <b className="asset-nouse">{t('fileNoUseTag')}</b>}</span>
                  </span>
                  {action && <button className="asset-do" onClick={action.run}>{action.label}</button>}
                  {misfit && projectTypeFor(assetLike(a)) && <button className="asset-do" onClick={() => void spinOff(a)}>{t('fileOwnProject')}</button>}
                  <MoreMenu label={t('fileMore', { name: a.name })} items={menuFor(a)} />
                </li>
              );
            })}
          </ul>
        </aside>

        <div className="split-gutter" role="separator" aria-orientation="vertical" {...split.gutterProps} />

        <main
          className={`st-main${hot ? ' drop-hot' : ''}`}
          onDragOver={(e) => {
            if (!e.dataTransfer.types.includes(ASSET_DRAG)) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
            setHot(true);
          }}
          onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setHot(false); }}
          onDrop={(e) => {
            setHot(false);
            const a = assetById(e.dataTransfer.getData(ASSET_DRAG));
            if (a) { e.preventDefault(); actionFor(a)?.run(); }
          }}
        >
          <div className="view-anim">{view()}</div>
        </main>
      </div>

      {drag && (
        <div className={`st-drop-say ${drag}`} role="status">
          <span>{t(drag === 'fits' ? 'dropFits' : 'dropMisfit', { type: t(TYPE_META[type].labelKey) })}</span>
        </div>
      )}
      {assetsOpen && focus && <div className="st-scrim" onClick={() => setAssetsOpen(false)} />}
      {note && createPortal(<div className="banner info st-note" role="status">{note}</div>, document.body)}
      {framePick && (
        <FramePicker blob={framePick.rec.blob} mode={type === 'image' ? 'single' : 'range'} onDone={(f) => void onFrames(f)} onClose={() => { drop([framePick.head]); setFramePick(null); }} />
      )}
      {blankOpen && <BlankCanvasDialog onPick={(w, h) => void blankCanvas(w, h)} onClose={() => setBlankOpen(false)} />}
      {removing && (
        <ConfirmDialog
          title={t('confirmDeleteAssetTitle')}
          message={t(used.has(removing.id) ? 'confirmDeleteUsedMsg' : 'confirmDeleteAssetMsg', { name: removing.name, size: formatBytes(removing.blob.size) })}
          confirmLabel={t('confirmDelete')}
          onCancel={() => setRemoving(null)}
          onConfirm={() => { setRemoving(null); void removeAsset(removing); }}
        />
      )}
    </div>
  );
}
