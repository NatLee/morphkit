# Map: App shell & converter flow

> On-demand map for AI sessions. Read this INSTEAD of re-reading the source files for
> orientation; grep the names below to jump precisely. If structure changed since this
> was written, trust the code and update this file. Covers: `App.tsx`, `Hero`, `DropZone`,
> `FileCard`, `RouteLine`, `BrandMark`, `SizeViz`, `FormatExplorer`, `RecentProjects`, `SettingsPanel`, `SettingControl`, `DualRange`, `Overlay`, `ConfirmDialog`, `FramePicker`, `InfoTip`,
> `InstallPrompt`.

## App.tsx (871 lines) — owns ALL convert-mode state

**State**: `items: Item[]` · `engine: 'idle'|'loading'|'ready'|'error'` · `engineDl {received,total}` ·
`skipped` (rejected names, 6s auto-clear) · `settings` (persisted via saveSettings) · `showSettings` ·
`editingId` · `preset` (+`presetRef`: id of the task picked on the home page, waiting for files) · `pdfExport` (PdfEditor `exportPreset` of the open editor; `closeEditor()` clears it with `editingId`) · `mode: 'convert'|'studio'` · `studioEnterId` (Studio skips launcher; cleared on manual
toggle). Refs: `itemsRef`, `settingsRef` (stale-closure mirrors),
`runningRef` + `waitersRef` (counting semaphore, cap = `settings.concurrency`). Module `let uid = 0`.
Local `useTheme()` hook: 3-state `pref` auto|light|dark (cycled by `toggle`; persisted to
`localStorage['morphkit-theme']`, anything else = auto) — auto follows `prefers-color-scheme`
LIVE via a matchMedia listener; `applyTheme` writes `dataset.theme` + the `theme-color` meta.

**Functions** (greppable): `acquireSlot`/`releaseSlot` · `updateSettings` · `patch(id, partial)` ·
`addFiles` (detectKind → defaultTarget → extractMeta per file; a convert `preset` is applied to every file it fits via `applyTask`, an editor preset opens the first fitting file, and the preset clears unless it is a batch task) · `browse(kind?)` (opens the ONE file picker, `pickerRef`, limited to a kind with `acceptOf`) · `pickTask` (tool → QR at once; else keeps the task as `preset` AND opens the picker for its kind) · `runTask(id, taskId)` (card suggestion: convert → `applyTask` + `staleResult`; editor → `openEditorFor`, a locked PDF asks for its password first) · `setOption`/`resetOptions` (per-file overrides, invariant 33) · `runConvert(id)` (item state around `convertFile` from lib/convertFile, which picks the pipeline; `multi` results are named .zip) · `changeTarget` (no-op when unchanged — re-tapping the active phone chip keeps the result; else drops `outUrl`) · `schedule(id)` (images run immediately EXCEPT image→pdf; a/v + pdf
queue through semaphore) · `addNote(text)` (Ctrl+V plain text or the DropZone "write a note" button → note-N.md doc item, editor opens) ·
`qrOpen` state (null closed / '' maker / text reader) renders `<QrTool>` (its .qr-overlay sits at z90 ≤640 so the z95 tab bar stays usable and the QR tab
toggles it closed; sticky head + .qr-foot close as fallbacks) · the top bar's QR button (first `.bar-btn`) + a search hit on the home panel + the FileCard tag open it ·
`mergeAll` + `merging` state (list head `mergePdf`: every pdf+image item → one PDF download,
shown when `mergeable` > 1) · `convertAll` · `remove`/`clearAll` (only drop items — `useBlobUrlOwner` revokes `outUrl` + `meta.preview` after commit) ·
`downloadAll` (fflate zipSync → morphkit.zip) · `isGifItem` (routes gif/apng to GifEditor) ·
`openAsProject(items)` (card menu, list head) · `openProject(id)` (localStorage `'morphkit-project'` → `<Studio enterProjectId>`; shared by "open as project" and the home "Continue" strip) · `showProjects()` (the list) · `startProject(files)` + `startDialog` = `useStartFromFiles` (components/StartFromFiles: the card button,
the list head button for all files, and backup ZIPs dropped on the home page) ·
`saveMediaEdit`/`saveEditedImage`/`saveEditedGif`/`saveEditedPdf`/`saveEditedDoc` (doc = replace file, status ready) (gif + pdf saves mark the item done immediately —
the edited file IS the deliverable; pdf save also clears `pdfPassword`). `unlockPdf(id, pw)` verifies with
pdf.js then patches `pdfPassword` + re-probes meta; `pwFor` state renders `<PdfPasswordModal>` (opened by
FileCard `onUnlock`, by `schedule` on a locked pdf, by `mergeAll` hitting a locked item, or by `runConvert`
catching `PdfPasswordError`).
OCR (invariant 32): `askOcr` is the `OcrConsent` every OCR job gets — the first caller sets `ocrAsk` (renders a
`<ConfirmDialog tone=accent>` with size + host), later callers await the same `ocrGate` promise. The OCR calls themselves are in lib/convertFile.
Effects: window `paste` (skipped while editor/drawer open), `keydown` Escape closes drawer.

**JSX shell**:
```
div.app (+ .studio-mode)
  header.topbar > div.topbar-in
    div.brand > <BrandMark/> + name
    nav.mode-nav > button×2 (navHome | navProjects + span.mode-nav-n = `projectCount`, read from idb at mount and reported by <Studio onProjectCount>)
    div.topbar-actions > button.bar-btn (QR) + select.bar-lang + button.bar-btn (theme: auto/sun/moon cycle) + button.bar-btn.bar-settings
  main → <Studio/>  |  section.workbench
    section.workbench
      input[type=file hidden] (the only picker of the page; `browse` sets its `accept`)
      div.banner.task-banner (preset chosen: name + what to add; batch → mergePdf button; cancel)
      <Hero compact={items.length>0}> <DropZone onFiles=addFiles onBrowse compact/> </Hero>
      <RecentProjects onOpen={openProject} onAll/> + <FormatExplorer chosen={preset} onPick={pickTask}/>   (only while the list is empty)
      div.banner.engine-banner (loading: .spinner + .engine-dl > .fc-progress > .fc-bar + .fc-pct) · div.banner.danger|warn (engine error / skipped)
      section.fl > div.fl-head (.fl-say: h1 count + counts and what the finished conversions did to the total, editor saves excluded · .fl-actions: open as project ·
        mergePdf (when mergeable > 1) · downloadAll (when more than one is done) · convertAll · clearAll · .fl-line = overall progress)
        + <FileCard/>×n + p.fl-foot (video note)
  {editingItem && (<GifEditor>|<ImageEditor>|<PdfEditor>|<SheetEditor>|<DocEditor>|<MediaEditor>)}   ← portaled to body
  {ocrAsk && <ConfirmDialog tone=accent/>}   (OCR download question)
  {pwFor && <PdfPasswordModal/>}
  {qrOpen !== null && <QrTool/>}
  div.drawer-overlay > aside.drawer > .drawer-head + div.drawer-lang (language buttons — shown ≤640 only, where the top bar hides its own) + <SettingsPanel/>   (showSettings)
  <InstallPrompt/>   (PWA add-to-home-screen card, self-hiding)
  nav.m-tabbar > button×3 home/projects/settings (phone-only bottom tabs, hidden >640 via CSS;
    mirrors the topbar nav + settings drawer — .mode-nav, .bar-lang and .bar-settings hide ≤640;
    PORTALED to <body>: .app is a stacking context (z-index:1), so the bar's z95 was trapped
    under body-portaled overlays like the QR sheet — z comparisons must happen at body level.
    TABS ARE MUTUALLY EXCLUSIVE: every tab closes the other surfaces (setQrOpen(null) +
    setShowSettings(false)) — the QR sheet is an overlay, not a route, and body-portaled QR
    would cover the .app-trapped settings drawer if left open)
  footer.footer   (hidden in display-mode: standalone)
```

PWA: `applyTheme` (useTheme) syncs the `theme-color` meta; the index.html inline script sets the
first-paint value (stored pref, else OS); `main.tsx` registers `public/sw.js` PROD-only (invariant 30).

**i18n keys**: backLabel settings themeAuto themeLight themeDark engineLoading engineError unsupported{names}
warnVideo filesCount{n} countDone/countWorking/countWaiting{n} batchResult{n,before,after} convertAll downloadAll clearAll close
tabConvert tabSettings (tab bar) · installTitle installBody installBtn installLater installIosHint
(InstallPrompt).

## FileCard.tsx (314) + RouteLine.tsx (34)

One row of the list: what it is | the journey | how it went | what to do. `lineOfFile` (lib/formats) gives the row its colour (`--c`).
`<RouteLine from to state progress label>` draws the conversion: a round station in the source's colour, a rail that fills (`--p`), and the station of the result —
round on the same line, SQUARE (`.rt-change`) when it changes to another. `ROUTE_STATE` maps `Item.status` to its state; running = `role=progressbar`, else `role=img`.

`KIND_ICONS` (lib/kindIcons, shared) has 5 kinds (doc = page-with-lines); `kindKey` picks
kindImage/kindAudio/kindVideo/kindPdf/kindDoc. `.fc-qr` tag (meta.qr) opens the QR tool via `onQr`. Doc rows: words chip (`docWordsN`), details `docWords`/`docChars`/`docLines`/`docSheets`; target lists come from `outputsFor(item.kind, item.file)` (docs vary by sub-type); "Open as project" is the first entry of the ⋯ menu for every file `projectTypeFor` knows (and a button in the list head for all of them). PDF rows: pages chip (`pdfPagesN`) instead of W×H; details add
`pdfPages`/`pdfPageSize`/`tagTitle`/`pdfAuthor`; quality slider also for pdf→jpeg/webp. PPTX rows: slides chip (`docSlidesN`) + `docSlides` detail. `locked` (encrypted &&
no `pdfPassword`) swaps convert for the `pdfUnlock` button and routes edit to `onUnlock`; `.fc-tag.warn` says it is locked.

**Own options** (invariant 33): `fields = fieldsFor(kind, target)`, `eff = effectiveSettings(settings, item.opts)`,
`overrides = activeOverrides(...)`. `.fc-overrides` always shows one chip per override (× sets the default back
through `onOption(id, key, settings[key])`), "Reset all" from two up. The Adjust button (`optsOpen`) opens `.fc-opts`: the suggested jobs, then
`<SettingControl>` for each field with `eff`, so `visible`/`disabled` rules follow the FILE's values, and the size comparison of a finished conversion.
A file that is `alone` in the list starts with its options open. Documents get no size verdict: 200 bytes of notes always become a "10000% larger" PDF.

State: `showDetails`, `copied` (1.5s), `optsOpen`. The "⋯" menu is `<MoreMenu>` (components/MoreMenu.tsx, shared with the project cards: its own open state, closes on a pick, pointerdown elsewhere and Escape).
`copyResult()` fetches outUrl → canvas → ClipboardItem PNG.
Props: `{item, settings, onOption, onResetOptions, onTask, onTarget, onQuality, onConvert, onRemove, onEdit, onToProject, onUnlock, onQr, alone?}`.

```
article.file-card.kind-*.status-*[--c]
  div.fc-main (grid)
    div.fc-what > div.fc-thumb>img | div.fc-icon>svg + div.fc-meta (p.fc-name + p.fc-info with .fc-tag×n)
    div.fc-route > b.fc-from + <RouteLine/> + select.fc-target
    p.fc-status(.sc-smaller|.sc-larger|.sc-same) > b + verdict + <Meter/>
    div.fc-controls > convert | download | unlock · edit · adjust · <MoreMenu> (open as project, copy, file details, remove)
  div.fc-overrides > span.fc-opt-chip×n (+ button ×)
  div.fc-opts > div.fc-tasks > button.fc-task(.on)×≤3   (`suggestionsFor(kind, file)`; click → `onTask(id, taskId)`)
    + <SettingControl/>×n + div.fc-quality (image jpeg|webp) + <SizeCompare before after target={sizeTarget}/>
  dl.fc-details > div.fc-detail-row > dt/dd  (+GPS → Google Maps link)
  p.fc-error (t(item.error ?? 'failed') — ConvertError keys) | p.fc-warn(.danger)
```

## SettingsPanel.tsx (32) + SettingControl.tsx (71)

The drawer holds the DEFAULTS for new files (title key `settings`, intro `p.sp-intro` says so). SettingsPanel maps
`SETTING_SECTIONS` × `SETTING_FIELDS` (lib/settingFields, see libs.md) to `<SettingControl field settings onChange>`;
it has no field markup of its own. SettingControl draws one field by `control.type`: select (option text ↔ the
choice's real value, so numbers stay numbers), range (`span.sp-val` = `control.show(value)`), check (label, then the hint in the same cell); `field.disabled(settings)` greys it, `hintWhen` gates the hint. FileCard reuses it with the
file's effective settings.
Pattern: `label.sp-field > span.sp-label [+span.sp-val] > select|input [+ span.sp-hint]`; checkboxes
`label.sp-field.sp-check`. Mounted ONLY inside `.drawer` (which forces `.sp-grid` to 1 column); App renders a `.drawer-bottom-close`
button after it, and ≤640 the drawer head is sticky with safe-area padding (the top X was unreachable
under phone browser chrome).

## DualRange.tsx (73) — two-handle slider, no useState

Props `{min, max, start, end, gap=0, onChange, format?}`. `valAt(clientX)` maps px→value via track
getBoundingClientRect. `down(which)` sets pointer capture **on the handle (e.target)** but move/up are
bound on the **track** — capture redirects events, moves arrive via bubbling. Do NOT change nesting or
add stopPropagation, it breaks dragging. `trackDown` grabs the nearest handle (mitigates small handles).
`.dual-track` has `touch-action:none` (required). DOM: `.dual > .dual-track (.dual-fill, .dual-handle×2) + .dual-labels`.

## FramePicker.tsx (178) — video → frames modal

Props `{blob, mode:'single'|'range', onDone(frames:{img:ImageData;delay:number}[]), onClose}`.
Caps: `MAX_FRAMES=120`, `MAX_W=960`. State: duration, pos, range, fps(4–12, default 8), busy, prog.
`seekTo(t)` promise + 1500ms fallback; `grab()` draws to offscreen canvas (willReadFrequently).
**Inlines its own createPortal + `.editor-overlay`** (does NOT use Overlay component — keep in sync).
DOM: `.editor.mini-modal.frame-modal > .ed-preview.mp-video.fp-preview>video[playsInline controls]` +
range input (single) | DualRange (range) + fps select + `.fc-progress` + `.ed-foot-main`.
`.fp-preview` is fixed 240px height (180px ≤640).

## Small components

- **BrandMark.tsx (9)**: the mark — an m, first arch round, second square — in the bar's own colours. The favicon (index.html), `scripts/gen-icons.mjs` and the
  README pictures draw the same shape.
- **Hero.tsx (22)**: the sign. `section.hero(.hero-compact) > div.hero-say (h1.hero-title > span.hero-accent, two lines) + children` (App puts the DropZone in it);
  compact (files listed) leaves only the children.
- **SizeViz.tsx (45)**: `SizeCompare {before, after, target?}` → `div.size-compare.sc-{smaller|larger|same}[role=img]` (3-col grid: .sc-label,
  .sc-track > .sc-bar.sc-before|.sc-after (+ .sc-target tick), .sc-num with the verdict in words)

  · `Meter {value, max, tone, label}` → `span.meter.mt-{accent|warn}[role=img] > span`. All sizes go through lib/sizeStats.
- **FormatExplorer.tsx (230)**: `section.fx > .fx-q (h2#fx-title "I have" + .fx-kinds > button.fx-kind×5 (--c, aria-pressed) + .fx-after + .fx-find: input.fx-search +
  link "all formats | by kind")`, then one of: `ul.fx-hits` (search: `searchFormats` — input / output / task; a hit shows that kind, a task hit is also picked) |
  `.fx-none` | <Overview> (`.fx-all > .fx-table-wrap > table.fx-table`, rows `formatRows`, columns `allOutputs`, a filled cell = `td > button` → that kind + output) |
  the map: `.fx-subs` for documents, `.fx-body > .rm` (one `.rm-branch` per `branchesOf(kind, doc)` (lib/formatMap): `.rm-turn` + `b.rm-name` + `.rm-stops > button.rm-stop(.on)`
  = an output) `+ .fx-detail` (what the chosen one does, what can be adjusted, `p.fx-needs`, the yellow button = `onPick(formatTask(...))` → App opens the picker),
  `.fx-tasks > button.fx-task` (`tasksFor`), `p.fx-ins` (what opens, .hit = the searched format, what can be edited).
  State: kind (localStorage `mk-fx-kind`), doc, out, view, query, hit; `show(kind, {doc, out, hit})`. A preset chosen elsewhere
  brings its kind into view. Strings: fx…, rtStay_/rtTo_<line>, docSub_<DocType>, fmt_<target> and the kind-specific description keys (`describeKey`),
  needs_<Needs>, and the format pick's name (`taskName`). ≤760 the map runs top to bottom.
- **RecentProjects.tsx**: `section.recent > h2 + .recent-list > button.recent-pj[--c]×≤3 (.k-tile, name, type · date) + button.link-btn`;
  reads `listProjects()` once per mount (live projects, newest first). Renders nothing without projects.
- **DropZone.tsx (43)**: `div.dropzone(.over)(.dz-compact)`: takes a drop, a click anywhere calls `onBrowse` (App owns the input); real buttons inside for the
  keyboard: choose files, and "write a note" when `onNewNote` is given. `compact` (App: items exist) = the slim strip above the list.
  `.dz-kbd` (Ctrl+V hint) is hidden on touch via `@media (hover:none)`.
- **Overlay.tsx (14)**: `createPortal(div.editor-overlay, document.body)` — invariant 17 lives here.
  Children must stopPropagation. Page scroll behind overlays is locked via `body:has(.editor-overlay)` CSS
  (plus `html:has(.editor-overlay)` with `overflow-y: clip`).
- **ConfirmDialog.tsx (50)**: Overlay + `.editor.mini-modal.confirm-modal[role=alertdialog]` with title, `.confirm-msg`,
  Cancel (`.btn-ghost`, focused on mount) and confirm (`.btn-${tone}`: danger by default, accent for App's OCR download question). Backdrop click and Escape cancel; keydown stops
  propagation so editor shortcuts underneath stay quiet. Used by Studio for every delete.
- The README formats picture (`docs/images/formats-*.webp` from `docs/images/formats.html`) is checked against lib/formats by
  tests/formatsPicture.test.ts; the app's own format list is FormatExplorer's overview.
- **InfoTip.tsx (47)**: `span.info-i` + portal `.tip-pop` (fixed-position tooltip, never clipped).
- **InstallPrompt.tsx (98)**: `.install-card > .install-icon + .install-text + .install-btns`.
  Captures `beforeinstallprompt` (Android/desktop → real install button) or shows the iOS
  Share → Add-to-Home-Screen hint; returns null when standalone or dismissed <14 days
  (localStorage `morphkit-install-dismissed`). Desktop corner card, phone full-width above tab bar.

## Cross-cutting

- localStorage: `morphkit-theme`, `morphkit-settings`, `morphkit-lang`, `morphkit-project`, `mk-layout`, `mk-sort`,
  `morphkit-install-dismissed`, plus one `useSplitter` key per resizable panel (`morphkit-iepw`, `morphkit-stw`,
  `morphkit-vwsw`, `morphkit-vwph`, `morphkit-gifph`, `morphkit-pdfpw`).
- Fixed/sticky inventory: `.m-tabbar`/`.install-card` (z95), `.drawer-overlay`/`.drawer` (z100/101),
  `.editor-overlay` (z110, Overlay + FramePicker), `.st-note` (z150), `.tip-pop` (z300),
  `.trk-head` (sticky left).
- Responsive architecture: see `docs/claude/styles.md`.
