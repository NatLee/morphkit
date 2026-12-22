# Map: styles.css (5415 lines) + responsive architecture

> On-demand map for AI sessions. styles.css is the ONLY stylesheet (design system
> "Cyberdeck" — neon tech + every component's CSS). Grep the `/* ============ name ============ */`
> banners to jump. Update this file when adding sections or breakpoints.

## Section order (banner names, top → bottom)

1. `:root` tokens + `[data-theme='light'|'dark']` palettes (bg/bg-raised/bg-sunken/panel/line/
   line-strong/ink/ink-dim/ink-faint/mark-bg/accent/accent-soft/**accent-ink (text on accent)**/
   **paint-red/blue/yellow/green/violet (signal palette)**/weave/danger/warn/ok/shadow/**glow
   (neon box-shadow)**) · dark = deep-space navy, surfaces step up clearly (contrast rule) ·
   fonts: display=Chakra Petch(+Noto Sans CJK), body=IBM Plex Sans(+TC/JP), mono=IBM Plex Mono ·
   radii 6/10 (--wobble-sm/-lg are legacy aliases, now sharp) · body 15px + **circuit-grid
   background (var(--weave) graph lines, 28px)** · `body::after` CRT scanlines (fixed, z999) ·
   native `select` fix
2. `top bar` — .topbar .brand .brand-name .mode-nav(Home | Projects, .mode-nav-n count; hidden ≤640) .topbar-actions(margin-left:auto) .lang-switch .theme-toggle
3. `hero` — .hero (**overflow:hidden — the floor/orb pseudos are wider than phone viewports**)
   + synthwave floor `.hero::before` (perspective grid, gridFlow anim) +
   drifting neon orbs `.hero::after` (orbDrift) · .hero-tagline (mono terminal prompt,
   ::before '>' + ::after blinking cursor) /.hero-title (clamp 36–54px)/.hero-accent
   (glow text-shadow + RGB-split glitch ::before/::after via `data-text` attr, glitchA/B
   keyframes) · **DEAD**: .hero-stage .format-card .stage-* .fsel (Hero no longer renders
   the stage — don't style these) · .hero-cta
4. `buttons` — .btn (**::after = hover sheen sweep; position:relative + overflow:hidden**), .btn-danger (`--danger` fill, `--danger-ink` text — both themes define the pair)
   .btn-accent (gradient accent→violet, --accent-ink text, --glow hover) .btn-ghost .btn-lg
   .btn-sub (.btn-sm lives near matrix section)
5. `workbench` — .workbench .dropzone (**HUD corner brackets = 8 background gradients,
   --dz-b/--dz-l**) .dz-glyph .dz-title .dz-hint
6. `banners` — .banner .danger/.warn/.info/.note .spinner
7. `batch bar` — .batch-bar .bb-info .bb-count .bb-progress(.bb-bar) .bb-done .bb-actions
8. `file list` — .file-card(.status-*) .fc-main .fc-icon .fc-thumb .fc-meta .fc-name .fc-info
   .fc-kind .fc-size .fc-controls .fc-target .fc-remove .fc-more(.fc-menu popover, z20; spans the card ≤640)
   .size-compare (rules live in the LAST section, `size pictures`) .fc-optrow(.fc-optrow-label .fc-opt-default .fc-opt-chip .fc-opt-toggle) .fc-opts(the file's own controls, an .sp-grid)
9. `details / quality / progress / warnings` — .fc-details .fc-detail-row .fc-quality .fc-progress
   .fc-bar .fc-progress-row .fc-pct .engine-* .fc-error .fc-warn
10. `settings drawer` — .drawer-overlay(z100) .drawer(z101, min(380px,92vw), right sheet)
    .drawer-head; `.drawer .sp-grid → 1fr` (drawer forces single column)
11. `settings fields` — .settings-panel .sp-intro .sp-section .sp-sec-title .sp-grid(minmax 190px) .sp-check
    .sp-field .sp-label .sp-val .sp-hint
12. `format list leftovers` — .mx-label (Studio's info modal) .chip(.out) (format chips, the home panel uses .chip)
13. `home panel` (FormatExplorer) — .fx .fx-q .fx-kinds .fx-kind(--c, .on) .fx-after .fx-tools .fx-search .fx-view .fx-kindview(--c)
    .fx-subs .fx-ins(.chip.hit) .fx-body(5fr|7fr; 1 col ≤760) .fx-col .fx-task(.on; ≤640 two columns of names) .fx-outs .fx-out(.on .set)
    .fx-need(.nd-engine ring, .nd-ocr filled) .fx-detail .fx-needs .fx-lbl .fx-chips .fx-opt .fx-quiet .fx-go .fx-foot .fx-tool .fx-legend
    .fx-hits .fx-none .fx-table-wrap(overflow-x) .fx-table(sticky row heads, vertical column labels) .sr-only · `home Continue` — .recent
    .recent-list .recent-pj(--c) .recent-all · .task-banner · .fc-tasks .fc-task(.active) · .fc-edited · .btn-sm
14. `editors (shared shell)` — .editor-overlay(z110, fixed grid-center, padding 20) .editor
    (min(760px,100%), max-height calc(100vh−40px), scrolls) .editor-wide(980) .ed-head .ed-title
    .ed-preview .media-preview.mp-video(42vh)/.mp-audio(84px) .gif-preview .track-sec .replace-row
    .ed-controls .ed-row .ed-grid(minmax 170px) .ed-mark-btns .ed-seg .ed-input .ed-foot .ed-foot-main .ed-hint
15. `dual range` — .dual .dual-track(h26, **touch-action:none required**) .dual-fill .dual-handle(16px) .dual-labels
16. `image editor` — .ed-toolbar(nowrap scroll; wraps ≤640) .ed-options(**intentionally nowrap
    fixed-height scroller — canvas must never move**) .opt-tool .opt-spacer · kbd/.kbd-hints/.dz-kbd ·
    .tool-btn(34px; 40 touch) .tb-sep .tb-color .swatches .swatch · .lp-colour .cp .cp-sv .cp-hue
    .cp-foot .cp-preview .cp-hex (ColorPicker) · .tb-slider · .ie-stage/.ie-canvas/.ie-overlay (legacy) ·
    .ie-textinput · `image editor v2`: .ie-layout(1fr | 8px .ie-gutter | min(--ie-panel-w,42vw)
    resizable 3-col; 1fr ≤720) .ie-gutter(col-resize splitter, touch-action:none, hidden ≤720) ·
    .split-gutter(generic splitter, same look as .ie-gutter; .h variant = row-resize 8px tall;
    hidden ≤760 — all driven by lib/useSplitter; .ie-layout column collapses to minmax(0,1fr) under the SAME condition as the layers sheet — width-only left landscape phones a dead 262px column)
    .ie-vpwrap .zoom-float
    .ie-viewport(max-h 54vh) .ie-inner .ie-canvas2(**touch-action:none**, checkerboard bg) .zoom-ctrl
    .zoom-val · .layers-panel(max-h 54vh) .layer-* .lp-head .lp-ops(labeled layer-ops grid ×4)
    .lp-hist/.lp-hist-head/.lp-hist-list/.hist-item(undo-history list) .lp-props .lp-row .lp-blend .lp-mask-btns
    .lp-layer .lp-layer-head .lp-title .lp-thumb .lp-actions(**hover-revealed; forced visible on touch**)
    .lp-name .lp-badge .lp-obj .layer-bg-row · `canvas size modal`: .canvas-modal .preset-grid .preset
    .size-row .size-field
17. `gif editor v2` — .gif-transport(nowrap scroll; wraps ≤640) .play-btn .gif-pos .gif-delay ·
    .strip(horizontal film strip) .thumb(.active/.dim) · .tb-select .cap-panel .cap-row .cap-text
    .num-sm .cap-dash
18. `pdf editor` — .pdf-editor(flex column) .pdf-tools(wrapping toolbar; .pdf-del hover = danger)
    .pdf-grid(auto-fill 150px, max-h 64vh scroller; ≤640 112px + flex:1 inside a 100dvh sheet) .pdf-status
    .pdf-page(.sel glow · .dragging · .over-before/.over-after neon drop bar) .pdf-thumb(aspect-ratio inline)
    .pdf-badge(.rot .deco) .pdf-page-foot .pdf-num .pdf-check(.on) .pdf-ins(28px on coarse pointers) .pdf-progress ·
    .pdf-body(1fr|auto|auto grid; .with-preview shows the aside — width min(--pdf-prev-w,46vw) + gap animate,
    closed = width 0 still mounted, visibility flips after the slide; 1 col ≤760) .pdf-gutter(splitter; hidden ≤760)
    .pdf-preview(64vh) — modal shell is FIXED height min(920px,100%) w/ grid+preview height:100% (stacked
    breakpoints reset to auto; ≤640 grid grows again) so the preview toggle never resizes the modal ·
    .pdf-preview-bar .pdf-dims
    .pdf-preview-stage(.noting crosshair) .pdf-preview-page(.zoomable zoom-in cursor; img pdfPrevIn fade)
    .pdf-zoom(z140 lightbox + .pdf-zoom-close) .pdf-note-pin(.active) .pdf-notes .pdf-note-row(.active)
    .pdf-note-idx · .pdf-wm(auto-fit grid) .pdf-wm-field(.pdf-wm-text .pdf-wm-color) .pdf-wm-btns .pdf-wm-apply ·
    .pdf-export .pdf-x-row .pdf-x-pw · .pw-modal(.shake, pwShake keyframes) .pw-file .pw-row .pw-input .pw-err ·
    .pdf-lock .fc-lock(.open) · inline: `.editor.ie-inline.pdf-editor` flex column, grid+preview fill ·
    `.file-card.kind-pdf .fc-icon` violet sits right after `.fc-icon` in the file-card section
19. `doc editor` — .doc-mdbar(2nd toolbar row, position:relative for popovers) .mdb-btn(.mdb-wide) .md-heading
    .md-pop(.md-pop-qr) .md-grid/.md-cell(.on hover-picker) · `.editor.ie-inline.doc-editor` (Studio text projects: flex column, .doc-body fills) · .doc-editor(.view-source/.view-preview collapse to one pane) .doc-tools .doc-body(2-col grid,
    58vh; ≤760 two rows; ≤640 100dvh sheet) textarea.doc-source(mono, tab-size 2) .doc-preview(always-light sheet)
    .doc-prose(readable prose: h1–h4, code/pre, blockquote, table scroller, img) · `.file-card.kind-doc .fc-icon`
    accent sits right after `.fc-icon` in the file-card section
20. `sheet editor` — .sheet-editor .sheet-tools .sheet-tabs .sheet-tab(.active .sheet-add .sheet-del)
    .sheet-rename .sheet-grid(58vh scroller; sticky thead th top / tbody th left, .sh-corner z3; td input
    transparent, .num right-blue; .sel outlines; tr.sh-header tint) .sheet-more · ≤640 100dvh sheet, 16px inputs
21. `qr tool` — .qr-tool .qr-tabs .qr-make(1fr|300px; 1 col ≤760, preview first) .qr-form ·
    **.qr-sec grouped section cards** (content = .qr-tpl+fields wrapped, style = .qr-style.qr-sec;
    .qr-sec-title mx-label heads each; .qr-preview is its own sunken stage card) · **.qr-color-chip**
    (tap-to-open colour rows: .qr-chip-dot/.qr-chip-hex/.qr-chip-caret, the ColorPicker renders only
    while a chip is open — state in QrTool; ≤640 the .qr-foot close row is hidden, the ✕/QR-tab close) · .qr-field
    .qr-text .qr-style .qr-colors .qr-canvas(.checker) .qr-payload .qr-actions · .qr-read .qr-drop
    (.drop-hot) .qr-video .qr-read-actions .qr-result .qr-decoded .qr-kind(-url) · .fc-qr chip · .dz-note ·
    ≤640: topbar .qr-btn hidden (QR opens from the home task list); .qr-overlay z90 (< .m-tabbar z95 → the tabs stay
    tappable and close the sheet) with an OPAQUE var(--bg) backdrop (a dimmed translucent one read as a modal window, not a tab
    page); APP-STYLE sheet: 100dvh `overflow:hidden` (never scrolls as a whole) — .qr-make rows
    `auto minmax(0,1fr)`: preview (order:-1, canvas 18vh cap, compact .qr-actions, .qr-payload hidden)
    pinned under the tabs, ONLY .qr-form scrolls; .qr-read scrolls likewise; .qr-foot pinned above the bar;
    .m-tabbar = repeat(4,1fr) — the rule lives in the MOBILE LAYER (an earlier-section override loses the cascade)
22. `studio` — desktop collapse: `.st-body:has(.st-assets.collapsed)` → max-content column, gutter + stats
    hidden · focus (≤760): .st-assets = fixed bottom sheet (translateY ↔ not-.collapsed, animation:none,
    72px FAB clearance) + .st-fab(.on, .st-fab-n badge) + .st-scrim + floating `.ed-foot` save pill,
    .st-export/.st-del/.type-badge hidden · .app.studio-mode(full-bleed) · .studio(**desktop: fixed height
    calc(100vh−96px); ≤760: height auto, page scrolls**) .st-bar .st-name
    .st-body(min(--st-assets-w,40vw)|8px .split-gutter|1fr, resizable; 1fr ≤760)
    .st-assets .st-main .view-anim .mixer .media-view .st-assets-head .st-import .st-empty .asset-row
    .asset-icon .asset-name .asset-size .asset-btns · `mixer timeline`: .rec-btn .tl-scroll .tl-inner
    .tl-row .trk-head(**sticky left, 172px = HEAD_W in Mixer.tsx — never change one side alone**)
    .tl-corner .trk-name .trk-btns .trk-gain .tl-ruler(30px) .tick .tl-body .lane(**72px = LANE_H**)
    .clip(**touch-action:none**; tracks cycle pigments via .tl-row:nth-child — row 1 is the ruler)
    .clip-wave .clip-name .clip-edge(8px; 14 touch) .playhead(top:-30px) · themed scrollbars group · `project launcher`: .st-launcher
    .launcher-title .pj-grid(minmax 200px) .pj-card(relative: anchors the "⋯") .pj-open .pj-name .pj-meta .pj-tags .pj-card > .fc-more (thumbnail corner; ends the row in .pj-list) .pj-explain .pj-note(.pj-warn) .pj-backup(.bk-never/.bk-stale/.bk-fresh)
    .pj-trash(.pj-trash-head h3 .pj-trash-list .pj-trash-name .pj-purge — a page of its own under the Trash filter) .pj-undo(restore toast)
    .pj-uses-head .pj-uses(3 cols → 2 ≤900 → 1 ≤560, one more card for "start from files") .pj-use(.ut-{type} sets --c)
    .pj-use-title .pj-use-desc · .pj-new (top-bar "New project") .pj-search (≤640 full row, 16px) .pj-group .pj-group-h .pj-empty · .pj-layout(220px rail | list; ≤760 one column) .pj-side(sticky)
    .pj-rail .pj-rail-h .pj-f(.on .warn; --c = type colour) .pj-f-dot .pj-f-name .pj-f-n .pj-f-size (≤760: the rail is one scrolling row
    of chips, headings/bars/sizes hidden) .pj-store .pj-main · .np .np-drop(.hot) .np-msg .mini-modal.np-modal (820px dialog; beats the 380px .mini-modal) ·
    `typed projects`: .type-badge .tb-audio/image/gif/video/pdf/text/sheet · `project bar`: .st-saved(.saved .saving .error) .st-download .st-download-more .st-job ·
    .asset-row(relative: anchors its menu) .asset-text .asset-used .asset-do · .st-takes .st-misfit .st-drop-say(.misfit) · .start-panel(container query at 560px) .start-takes .start-becomes .start-facts .start-hint · .start-ask .start-names .start-options .start-option ·
    `inline editors`: .ie-inline-wrap .editor.ie-inline(flex column, overflow hidden, viewport fills) ·
    `video workspace`: .vw .vw-top(1fr|8px .split-gutter|min(--vw-side-w,44vw); 1fr ≤760)
    .vw-preview(var(--vw-ph, 34vh) via .split-gutter.h; 26vh ≤640) .vw-side .vw-extract .vw-note ·
    `launcher v2`: .pj-thumb .pj-body .pj-list .mini-modal .meta-list .confirm-msg .rz-grid .bg-check
    .vw-pick .frame-modal .fp-preview(240px; 180 ≤640) .st-note(fixed toast z150, safe-area aware) ·
    .footer-link · .st-tabs · `media view`: .media-grid .media-card .media-thumb .media-name .media-actions ·
    `info tooltip`: .info-i .tip-pop(fixed z300)
23. `footer` — .footer
24. `pwa / app shell` — .install-card (fixed corner card, z95; phone: full-width above tab bar)
    .install-icon .install-text .install-btns · .m-tabbar (base display:none — shown ≤640 in the
    mobile layer) · .wand-global lives in section 16 (text tool-btn, width:auto)
25. `shared motion` — `rise` keyframes (**end frames MUST be `transform:none`** — invariant 17)
26. `responsive & motion` + **mobile optimization layer** (see below)
27. `micro-interactions` — tap-highlight, :active press, focus-visible, .drop-hot, modalPop,
    `prefers-reduced-motion` (last block in file)

**Appended at the END of the file — `size pictures (SizeViz)`**: .size-compare(.sc-smaller/.sc-larger/.sc-same; .sc-label .sc-track
.sc-bar.sc-before/.sc-after .sc-target .sc-num) · .stack(.stack-bar > span[--c](.muted hatched) .stack-legend .stack-note) · .meter(.mt-accent/.mt-warn)
· .meter span takes `--meter-c` (Meter `color`), else the accent · placement: .bb-viz (full-width row of the batch bar) .pj-quota · ≤640: the compare numbers drop under the bars.

## Responsive architecture (all breakpoints, why)

| Query | What |
|---|---|
| app-mode: `≤760px, OR ≤540px tall, OR coarse+≤920px` (= APP_MQ in ProjectWorkspace.tsx) | .st-body + .vw-top collapse to `minmax(0,1fr)` — NEVER bare `1fr`: min-content of wide workspaces (mixer/pdf) blows the track past the screen, and the rule must repeat `.st-body:has(.st-assets.collapsed)` or the desktop max-content collapse template outranks it; rows are pinned `auto minmax(0,1fr)` (default auto rows + align-content stretch handed half the leftover height to the fit-content assets row → dead band above the editor); collapsed assets head shows the count/size again (desktop hides it); .split-gutter hidden; pdf-body + doc-body stack; **.studio → height:auto (page scrolls like a normal mobile page)**; .st-assets max-height 30vh; inline .layers-panel 32vh |
| `≤720px` OR `≤540px tall` OR coarse-pointer ≤920 (image editor) | **.layers-panel → fixed bottom sheet** (translateY 105% ↔ .open, z130, 62dvh) + .lp-scrim (z129) + .lp-fab shown (toggle lives in ImageEditor.tsx panelOpen state); inline .ie-viewport bumps to 56vh |
| `≤640px` OR `≤540px tall` OR coarse-pointer ≤920 (image editor) | `.editor-overlay > .editor:has(.ie-layout)` → **100dvh GRID, paint-app style** (short-viewport variant also resets overlay padding, editor max-width/height/radius, hides .ie-gutter): areas 'head head'/'rail canvas'/'rail options'/'foot foot', 50px left column; `.ed-toolbar` = vertical scrolling tool RAIL, `.ed-options` thin bottom strip, `.kbd-hints` hidden; .ie-viewport flex + .ie-inner margin:auto centers the canvas |
| app-mode (inline image editor) | `.editor.ie-inline:has(.ie-layout)` → same rail grid (no head row) + `position:relative`; the rail is `position:absolute; inset:0` in its own grid area so its ~900px content never sizes the grid row (the old vh cap did but ended the border mid-air) and it always runs exactly canvas+options tall; `.ie-layout`/`.ie-vpwrap`/`.ie-viewport` height:100%, viewport `display:flex` + `.ie-inner{margin:auto}` centers the canvas (same as the modal); both app rails: bottom mask-image fade + 26px bottom padding = scroll hint |
| `≤640px` OR `≤540px tall` OR coarse-pointer ≤920 (gif/video modals) | `.editor:has(.gif-preview)` / `:has(.mp-video)` → 100dvh flex column: preview flexes to own the screen, transport + film strip / trim stay pinned, `.ed-controls` scrolls in place (26vh gif / 44vh video cap); audio keeps the plain sheet |
| app-mode (studio focus) | `.st-focus-btn` shows (hidden on desktop); `.studio.st-focus` hides `.st-assets`+`.split-gutter`, `body:has(.studio.st-focus)` hides `.topbar`/`.m-tabbar`/`.footer` — workspace owns the screen; `.studio.st-focus` gets a REAL `height` of exactly 100dvh (not just min-height — WebKit doesn't stretch flex children from min-height alone) + padding-top `14px + env(safe-area-inset-top)` (the hidden topbar carried the notch padding); the app gutter is zeroed for every project type. The bar hosts everything: `.st-fab` (assets toggle, 38px bar button + `.st-fab-n` badge), `.st-download` and the project menu; the editors' `.ed-foot` is display:none, `.st-back-txt` + the bar spacer hidden, `.st-name` flexes. Bottom is clear → `.st-main` padding-bottom 10px+safe (0+safe full-bleed). **Every project type is FULL-BLEED in focus**: all inline editors shed the card (border/radius/shadow); the image grid keeps padding 0 with the frameless viewport (padding 10) and an options strip whose padding-bottom extends its background into the home-indicator inset; gif/pdf/doc editors get `padding: 4px 10px calc(10px + inset-bottom)`; doc scrolls whole (`overflow-y:auto`) but GIF and PDF are APP-STYLE pinned: gif preview YIELDS (`flex:0 0 auto; height:30vh` + `grid-template-rows:100%` + canvas max-height 100% — a flex:1 preview buried the settings with no scroll hint), transport = one swipeable row, strip pinned, `.ed-controls` takes the REST (`flex:1`, border-top, thin scrollbar, side padding clears the iOS back-swipe zone, and CSS scroll-shadows — accent glows via local/scroll background-attachment that appear only while content hides past either end), editor `overflow:hidden`; pdf editor `overflow:hidden` with `.pdf-body` scrolling in place (toolbar + foot pinned); `.vw` gets `overflow-y:auto`; `.mixer`/`.vw` carry the same gutter + bottom inset; `.st-bar` keeps its own 12px gutter; `.st-main` padding-bottom 0. App-mode `.pdf-tools` is a nowrap swipeable row (scrollbar hidden, children flex-shrink 0) |
| app-mode (studio assets) | `.st-assets-toggle` chevron shows; `.st-assets.collapsed` keeps only the head row (phones start collapsed); `.editor.ie-inline .ed-foot .btn` compacted (export button) |
| `≤720px` (layers sheet) | **`.layers-panel.open` selector must ALSO match `.editor.ie-inline .layers-panel.open`** — the inline base selector is (0,3,0) and otherwise wins, leaving the sheet stuck off-screen; the open sheet is flex column with `.lp-colour`/`.lp-hist` ordered last so layer rows come first |
| `≤720px` OR `≤540px tall` OR coarse-pointer ≤920 | .ie-layout → 1 column (same condition as the layers sheet) |
| `≤640px` (phone) | .app gutter 16px; .topbar wraps; hero compact; dropzone compact; .bb-actions full-width grow; file-card controls grow + .fc-details 1col; .fc-target hidden →
.fc-chips target chip row shown (native select popup covered the card); **modal editors become full-width sheets** (.editor-overlay padding 0, .editor 100% wide, radius 0, safe-area padding, 100dvh cap); .media-preview.mp-video 34vh; .ie-viewport/.ie-canvas 44vh + .layers-panel 240px; .ed-toolbar + .gif-transport wrap into rows (.ed-options stays a nowrap scroller on purpose); drawer + studio compact; **text/number inputs + selects → 16px font (iOS focus-zoom guard)**; .fp-preview 180px; .vw-preview 26vh |
| `≤640px` (app tabs) | `.m-tabbar` → fixed bottom grid ×3 (z95, safe-area padding); `.mode-nav` and the top bar's `.lang-switch` hidden (tab bar owns mode switching; `.drawer-lang` shows the language buttons inside the settings page); `.app`/`.app.studio-mode` get padding-bottom clearance; `.st-note` + `.install-card` raised above the bar |
| `≤640px` (settings) | drawer → full-screen APP PAGE under the tab bar (z90/91, the 設定 tab toggles it like QR): flex column, head + `.drawer-bottom-close` pinned (close carries the 76px tab-bar clearance), ONLY `.settings-panel` scrolls |
| app-mode (toolbars) | **mobile-layer block** (must stay after the ≤640 `.ed-toolbar{flex-wrap:wrap}` or it loses the cascade): `.pdf-tools` / `.mixer .gif-transport` / `.doc-tools` / `.doc-mdbar` become nowrap swipeable rows (scrollbar hidden, children flex-shrink 0); `.md-pop` goes `position:fixed` above the tab bar (the strip's overflow would clip an absolute popover); `.vw-tabs` shows (video/audio pane switch, `.vw.vw-pane-*` hides the other pane); `.trk-head:not(.tl-corner)` is FORCED to 72px (= LANE_H) w/ compact name/buttons/gain — the coarse bumps grew it to ~90px and rows misaligned with their lanes |
| `@media (display-mode: standalone)` | installed PWA: `.footer` hidden; `.topbar` padding-top honors `env(safe-area-inset-top)` (22px desktop / 14px ≤640) |
| `≤400px` | gutter 12px, hero-title 34px, lang buttons tighter |
| `@supports (height:100dvh)` | .studio/.st-launcher/.editor switch to dvh (mobile URL-bar resize) |
| `@media (hover:none)` | .lp-actions always visible; .clip-edge tinted; .kbd-hints/.dz-kbd hidden; .zf-xy (zoom-float cursor coords) hidden — no hover, no coords |
| `@media (pointer:coarse)` | .tool-btn 40px, dual-handle 22px, swatches 18px, clip-edge 14px, layer/track buttons enlarged, .btn min-height 40px, thumbs 56px, overscroll-behavior:contain on scrollers; .ed-options scrollbar hidden (swipe scrolls) |

Also: `body:has(.editor-overlay), body:has(.drawer-overlay) { overflow:hidden }` (scroll lock) ·
`.st-note` bottom uses `env(safe-area-inset-bottom)` · viewport meta has `viewport-fit=cover` (index.html) ·
**html/body: `overflow-x: clip` (+hidden fallback) and `overscroll-behavior-x: none`** — the page
never pans sideways (a horizontal drag would trigger the browser's back/forward swipe); horizontal
strips (.ed-options/.ed-toolbar/.gif-transport) get `overscroll-behavior-x: contain` on coarse pointers.

## Rules when touching CSS here

1. New component styles go inside the matching banner section; new breakpoint rules go in the
   mobile layer (section 26) so they win the cascade.
2. Never shrink `.trk-head` / `.lane` without changing `HEAD_W` / `LANE_H` in Mixer.tsx.
3. Hover-only affordances need a `@media (hover:none)` fallback.
4. New drag surfaces need `touch-action:none` (CSS or inline) + setPointerCapture.
5. Fixed-height stages (`.ed-options`, `.media-preview.*`) are intentional anti-layout-shift
   devices — don't make them auto-height. A grid stage whose child uses `height:100%`/
   `max-height:100%` (`.mp-video`, `.vw-preview`, mobile `.gif-preview`) MUST keep
   `grid-template-rows:100%` + `overflow:hidden`: with the default auto row the child's
   intrinsic pixel size wins and the media overflows onto the controls below.
6. Keyframes must end `transform:none` AND transform-animating entrances use fill `backwards` — a finished
   'both'/'forwards' fill keeps a transform that overrides sheet slides and traps fixed descendants
   (invariant 17).
7. `.tool-btn.active:hover` keeps `color: var(--bg)` (invariant 6).
8. The page body must NEVER scroll horizontally (html/body overflow-x clip stays; a decorative
   element wider than the viewport gets clipped by its own container, like `.hero`).

## Dead CSS (kept, unused)

No component renders these classes any more (checked with grep over `src/**/*.tsx`): `.lp-obj`,
`.media-view` / `.media-grid` / `.media-card` / `.media-thumb` / `.media-name` / `.media-actions`,
`.rz-grid`, `.bg-check`, `.btn-lg`, `.hero-cta`, and the old hero conversion stage (see app-shell.md).
Don't style them; delete them in a change that also checks the screens they used to belong to.
