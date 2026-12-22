# Map: projects (Studio, list, workspace), Mixer, VideoWorkspace, MediaEditor

> On-demand map for AI sessions. Read this INSTEAD of re-reading the source files for
> orientation; grep the names below to jump precisely. Update when structure changes.
> Type shapes (Clip/Track/MixerDoc/PdfDoc/GifDoc/ProjectRec/AssetRec/InboxItem, empty* factories, uid) live in
> `lib/studioTypes.ts`; audio graph in `lib/audioEngine.ts` (see docs/claude/libs.md).
> **Naming**: users see 專案 / Projects / プロジェクト everywhere; "Studio" survives only in code (component, CSS classes, `mode==='studio'`).

How a file becomes part of a project, start to end: every way in (picked, dropped, pasted, "open as project",
a backup, an upgraded old record) stores the file as an asset and appends an `InboxItem` to `ProjectRec.inbox`.
The open workspace works through the inbox from the front (`settle`), converting first where `useIn` says so;
PDF pages, GIF frames and image layers are placed by the open editor. Files are never overwritten by PDF/GIF/image
editing: the document (`pdfDoc`, `gifDoc`, `imageDoc`) points at them. Text and sheets ARE their file (`textAssetId`).

## Studio.tsx (262) — owns the project records

Shows `ProjectList` or, for `cur`, `ProjectWorkspace` (keyed by id). Props `enterProjectId?` (App's "open as project" /
"Continue": skip the list), `onProjectCount?` (nav badge), `askOcr`.

**State**: `projects` (live) · `trash` (newest first) · `curId` · `note` (6 s) · `saveState` · `pending` ({trash}|{purge}: the
ConfirmDialog) · `justTrashed` (restore toast, `TRASH_TOAST_MS`). **Refs**: `curRef` (the open record ahead of React,
invariant 14) · `stored` (ids in IndexedDB: a new project nobody touched is dropped on leaving).
**Functions**: `patch(id, p, touch = true)` — THE mutation funnel (ignores an id that is not open; `touch: false` = bookkeeping,
`updatedAt` stays) → `saver.schedule('p:'+id)` · `open`/`leave` (flush first) · `create(type)` · `adopt(made)` (records already in
IndexedDB) · `spunOff` · `askTrash`/`moveToTrash`/`restore`/`purge` (invariant 35) · `backup` (packProject → download → `exportedAt`).
`saver` = one `Saver` (lib/saver, `SAVE_DELAY_MS`), flushed on leave, pagehide, hidden tab and unmount; `beforeunload` warns while
something waits. `useStartFromFiles` gives `start` + its dialog.

## ProjectList.tsx (460) — the launcher

Props `{projects, trash, onOpen, onCreate, onFiles, onBackup, onTrash, onRestore, onPurge}`; reads assets itself for `pjStats`,
`trashStats` and `thumbs` (lib/projectThumbs, blob: URLs owned by `useBlobUrlOwner`).
State also: `filter` (read through `shown = liveFilter(...)`) · `npOpen` (dialog) · `query` · `phone` (rows always, ≤640) ·
layout `'mk-layout'` / sort `'mk-sort'` (`useStored`) · `metaPj` + facts (info dialog: `openMeta`, `metaRows`) · quota.
**DOM**: `picker` (const, in the page OR the dialog, never both) = `.np > .pj-uses-head(h3#np-title) + .pj-uses > button.np-drop
(files, also backups) + button.pj-use.ut-{type}×7`. `.studio.st-launcher > .st-bar (title, .pj-new, .pj-search, sort, .ed-seg grid|list, restore a backup)`, then
`section.pj-first` (`p.pj-explain` + picker) on the first visit, otherwise `.pj-layout > aside.pj-side (nav.pj-rail > .pj-f rows · .pj-store > .pj-note + .pj-quota) +
.pj-main (.pj-trash | .pj-empty | section.pj-group per `groupByAge` > .pj-grid|.pj-list > card(p))`.
`card(p)` = `.pj-card[--c] > button.pj-open (.pj-thumb, .pj-name, .pj-meta, .pj-tags = type name + .pj-backup, <Meter> only when sorted by size) + <MoreMenu>`
(project info · back up as ZIP · delete). Two hidden inputs: files (`ACCEPT`), backups (.zip); both go to `onFiles`.

## ProjectWorkspace.tsx (720) — one open project

Props `{project, latest(), patch, saver, saveState, onLeave, onBackup, onDelete, onOpen, onStart, askOcr}`. `latest()` = the newest record; async code
must read it, not `project`.

**Files in**: `addFiles(files, at?)` (the only way in: store → assets → inbox; names an `autoNamed` project) · `queueAsset(a)` (an old file
again) · files `useIn` has no use for are NOT stored: they go to `misfits` → `<MisfitNotice>` (why, what fits, `onStart` = a project of their own) ·
`drag` ('fits' | 'misfit', from `mayFit`) → `.st-drop-say` while files hang over the page; the whole `.studio` is the drop target · `settle()` (effect on inbox/job/framePick/`turn`; first item only: `useIn` null → message, `'frames'` → FramePicker, `{to}` →
`convertHead`; video → `videoDoc`, sound → `placeSound` → `withSound`, first picture → base, document → `textAssetId`) ·
`replaceHead` (the converted file takes the item's place; stops when the workspace is gone, `alive`) · `converted` (never convert twice) ·
`drop(items, more)` takes items out of the inbox in the same patch as their result.
**Editing files in place** (text, sheet, image base): `rewrite(id, make)` → `saver` key `a:<id>`, encoded only when it is written.
**Files out**: `formats`/`format` (`projectFormats`, `downloadFormat`) · `renderResult` (own format: mix WAV, `muxVideo`, the document,
or `handle.current.render`) → `download(wanted)` → `convertFile` when another format is wanted. PDF → PDF opens the editor's own export dialog
(`openExport`). A video without tracks is one ordinary conversion, so it keeps its own sound.
**One file**: `actionFor(a)` (the button: Add / Open / Use this video) · `menuFor(a)` (download the original · as background · sound only · new project from
it · remove → ConfirmDialog → `removeAsset`: `withoutAsset` + `dropAssetBuffer`, then `epoch` remounts the editor) · `used` = `assetsUsedBy`.
**Editors** get `handle` (`EditorHandleRef`: `render`, `openExport?`, `settled?`) and, for PDF/GIF, `project` (`ProjectBinding`: `doc`, `asset`, `queue`, `onDoc(doc,
placed)`, `onAddFiles`, `say`). Pseudo-Items for image/text/sheet are memoized (invariant 15).
**Layout**: phones start in focus mode (`APP_MQ` = the stacked-studio media block in styles.css; invariant 24): `focus`, `assetsOpen` (bottom sheet
behind `.st-fab`), `split` = useSplitter('morphkit-stw', 290, …).
**Which page is from which file** (PDF projects): `marks` (`FileMarks`, `fileLetter` in lib/projectFiles) gives every file a letter in its line's colour, on its row and,
through PdfEditor's `marks` prop, under each of its pages.
**DOM**: `.studio > .st-bar (back · .k-tile.st-type · input.st-name · .st-saved · spacer · .st-fab · .st-download (main button + format MoreMenu) · .st-more ·
.st-focus-btn) + .st-job? + .st-body > aside.st-assets (.asset-list > .asset-row[draggable] > .asset-icon + .asset-text + .asset-do + MoreMenu) +
.split-gutter + main.st-main[.drop-hot] (editor or <StartPanel>)` · portal `.st-note` · FramePicker · BlankCanvasDialog.
Dragging a file row uses the `ASSET_DRAG` type; the `.asset-do` button is the touch path.

## The small pieces

- `StartFromFiles.tsx`: `useStartFromFiles({onOpen, say})` → `{start(files), dialog}`, used by App and Studio. One file → its project; several →
  `.start-ask` dialog (together in a type from `projectTypesFor`, or one each); ZIP → `unpackProject`; unknown files are named.
- `StartPanel.tsx`: `.start-panel`, what an empty project shows: `.start-takes` (file → what it becomes, from `takenBy`), the picker (`acceptFor(type)`), extra buttons as
  children, `.start-facts` (what does not fit, what can be downloaded); `brief` = sentence and button only (a video project with tracks but no film). Also `takesNames`
  (one line, used by the file panel and the new-project cards) and `MisfitNotice` (`.st-misfit`).
- `BlankCanvasDialog.tsx`: size presets for an empty picture or frame. `TypeGlyph.tsx`: the icon of a project type.

## Mixer.tsx (463) — multi-track timeline

**Module constants — keep in sync with CSS**: `HEAD_W = 172` ↔ `.trk-head{width:172px}` · `LANE_H = 72` ↔ `.lane{height:72px}` (vertical drag→track
quantiser) · ClipWave canvas height 52 · ruler 30px (`.tl-ruler`, `.tl-corner`, `.playhead{top:-30px}`).
`.lane`'s 80px repeating-gradient grid only aligns at zoom=80. **Never change one side alone.**

**State**: zoom (px/sec, default 80, clamp 8–400) · sel (clip id) · playing · playPos · recording ·
recElapsed (100ms tick) · busy · err (mic denied, 4s clear).
**Refs**: handleRef (PlayHandle) · rafRef · recRef (MediaRecorder) · recTimerRef · scrollRef (.tl-scroll,
fit() measures) · fitDoneRef (auto-fit once) · dragRef {mode:'move'|'l'|'r', clipId, startX, startY,
origTrackIdx, orig} · docRef (fresh doc during pointermove bursts).

**Functions**: `commit(fn)` — single mutation funnel → onChange · `fit()` · `patchTrack`/`removeTrack`/
`addTrack` · `patchClipById`/`relocateClip`/`removeClip`/`splitSelected` · `stop`/`togglePlay` (rAF tick
vs `audioCtx().currentTime - h.t0`) · `toggleRecord` (getUserMedia→MediaRecorder) · "one after another" button
(`arrangeInSequence` from lib/mixDoc, disabled when `isInSequence`, with one undo) · `clipDown(mode, trIdx, c)` (stopPropagation + preventDefault + setPointerCapture) ·
`clipMove` (dx/zoom; move also `round(dy/LANE_H)` picks target track) · `seekFromRuler` · window keydown
Delete/Backspace (skips inputs). `ClipWave` = module sub-component, canvas from `peaks()`.

**DOM**: `.mixer > .gif-transport (play-btn, rec-btn[.recording], InfoTip, .gif-pos[.rec-time], sep,
addTrack, split, arrange, .zoom-ctrl(−/val/+/fit))` + `.banner.danger?` +
`.tl-scroll > .tl-inner{width: laneW+HEAD_W} > .tl-row(.trk-head.tl-corner + .tl-ruler>.tick[.major]×n)
+ .tl-body > .tl-row[.active]×tracks (.trk-head(sticky left; input.trk-name, .trk-btns M/S/×,
input.trk-gain) + .lane > .clip[.sel]{left:start*zoom, width:duration*zoom} (canvas.clip-wave,
.clip-name, .clip-edge.l/.r)) + .playhead{left: HEAD_W+pos*zoom}`. Without clips the `empty` prop is shown in place of the timeline. Downloading is the workspace's job.

**Touch**: `.clip` has touch-action:none + pointer capture (drags work). `.tl-ruler`/`.lane` deliberately
have NO touch-action — touch-drag there must keep scrolling the timeline; ruler seek is tap-only.
`.clip-edge` widened to 14px + visible tint on touch via media queries.

## VideoWorkspace.tsx (157)

Props: videoAsset|null, doc: VideoDoc, onDoc(fn) (functional patch), onRecorded, onAudioExtracted(wav, srcName),
bufVer, names, activeTrackId, onActiveTrack, `empty` (shown without a video), `emptyMix` (shown without tracks).
State: duration (loadedmetadata; back-fills trimEnd once) · busy · note (extract failure, 4s) ·
pane 'video'|'audio' (`.vw-tabs` seg — PHONE pane switch, CSS-gated: desktop shows both panes and hides
the tabs; `.vw.vw-pane-*` hides the other pane, both stay mounted; switching to audio pauses the video) ·
`sideSplit`/`prevSplit` = useSplitter('morphkit-vwsw' 200–460 / 'morphkit-vwph' 140–600 axis y) →
`--vw-side-w`/`--vw-ph` vars on .vw-top + two .split-gutter elements (side width, preview height).
Memo `url` objectURL (revoked). `onTrim(s,e)` scrubs `video.currentTime` to the moved handle (never
seek-back — invariant 13). `extract()` = `extractAudio(file, trimStart, trimEnd||duration)` →
onAudioExtracted (catch → `extractNoAudio` note). With tracks on the timeline a
`.vw-note` says that they replace the film's own sound. The audio timeline aligns to the TRIMMED video start (invariant 16).
DOM: `.vw > .vw-top (minmax(0,1fr)|gutter|side, resizable; 1fr ≤760) > .vw-preview(video[controls
playsInline] | empty) + .split-gutter + .vw-side (sp-label+InfoTip, sp-val, DualRange,
.vw-extract(btn+InfoTip), .vw-note?)` + `.split-gutter.h` + `<Mixer>`.
`.vw-preview` height var(--vw-ph, 34vh) (26vh ≤640).

## MediaEditor.tsx (303) — converter-queue A/V edit modal

Portaled modal (createPortal direct, not Overlay). Collects a sparse `MediaEdit` for one Item —
never touches bytes. Props `{item, onSave(id, edit|undefined), onClose}`.
State: duration, start, end, volume (0–2, previewed clamped ≤1), speed (SPEEDS 0.5–2), rotate
(live inline `transform: rotate()` on the video; 90/270 append `scale(rotScale)` — a layout
effect on [rotate, duration] fits the rotated bbox into the fixed-height stage via stageRef,
else sideways video overflows it), mute, audioTrack (File|null; forces mute false,
disables the checkbox). Refs: mediaRef, audioPickRef, stageRef. State also: rotScale.
Functions: `onLoaded` · `onTime` (pause at end−0.02, NO seek-back — invariant 13) · `onTrimChange`
(pause + scrub to moved handle) · `markStart`/`markEnd` (0.1s guard) · `playFromStart` · `reset` ·
`save` (emit only non-defaults: trimStart if >0.05, trimEnd if < duration−0.05; rotate/mute/audioTrack video-only).
DOM: `.editor-overlay > .editor > .ed-head + .ed-preview.media-preview.mp-video|.mp-audio (fixed height:
42vh/84px, 34vh ≤640 — fixed so trim updates never shift layout) + .ed-controls (.ed-row trim: sp-label,
DualRange, .ed-mark-btns×3 · .track-sec video: speed select + .ed-seg rotate×4 · .track-sec audio:
volume range, speed (audio-only), mute check, .replace-row picker) + .ed-foot (reset · cancel/save)`.
No Escape handler, no focus trap. A 90/270 rotation is scaled down (`rotScale`) to fit the fixed stage.
