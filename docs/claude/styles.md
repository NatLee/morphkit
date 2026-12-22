# Map: styles.css + responsive architecture

> On-demand map for AI sessions. styles.css is the ONLY stylesheet. Grep the
> `/* ============ name ============ */` and `/* ---- name ---- */` banners to jump.
> Update this file when adding sections or breakpoints. The look itself is described in
> CLAUDE.md, "Design language".

## Tokens (top of the file)

- `:root`: `--font-display` / `--font-body` / `--font-code`, the whole type scale (`--fs-s` 13px, `--fs-m` 15, `--fs-l` 18, `--fs-xl` 22,
  `--fs-2xl` 28, `--fs-touch` 16 = fields on phones), `--bar-h`, `--page` (content width), `--panel` (ink at 7%, a quiet ground), `--ring` (focus, selection).
- `:root[data-theme='light'|'dark']`: ground (`--bg` `--bg-raised` `--bg-sunken`), lines (`--line` `--line-strong`), text (`--ink` `--ink-dim`),
  signs (`--bar` `--bar-ink` `--bar-dim` `--bar-line` `--sign`), the main action (`--accent` + `--accent-ink`, `--accent-soft`),
  `--mark` = the accent where it is a line or text (yellow on white cannot be read), a choice that is on (`--on` `--on-ink` `--on-line`),
  one colour per line `--k-image|gif|audio|video|pdf|text|sheet` + `--k-ink` (written on it), `--danger`(+`--danger-ink`) `--warn` `--ok`,
  `--scrim` `--shadow` `--radius` `--radius-lg`, and `--cut` / `--cut-lg` (dark only: the cut corners, a clip-path).
- Never write a colour or a font size outside these. A kind's colour reaches CSS as `--c` (inline, or `.ut-<type>`), from `lineColor()` in lib/formats.

## Sections, top → bottom

1. `top bar` — .topbar > .topbar-in: .brand(.brand-svg) .mode-nav(.mode-nav-n; hidden ≤640) .topbar-actions .bar-btn .bar-lang · .ed-seg (also .lang-switch:
   one choice out of a few) · .theme-toggle (square icon button)
2. `the sign` — .hero(.hero-compact) .hero-say .hero-title .hero-accent · .dropzone(.over .dz-compact) .dz-glyph .dz-title .dz-do .dz-kbd
3. `buttons` — .btn + one of .btn-accent (the ONE main thing on the page) .btn-strong (main thing of a row) .btn-ghost .btn-quiet .btn-onsign (on black)
   .btn-danger, sizes .btn-lg .btn-sm · .link-btn · `.on` / `aria-pressed` = a choice that is on
4. `workbench`, `banners` — .banner(.danger .warn) .spinner .task-banner
5. `the file list` — .fl .fl-head .fl-say .fl-saved .fl-actions .fl-line .fl-foot · .file-card (grid of .fc-what | .fc-route | .fc-status | .fc-controls) .fc-thumb
   .fc-icon .fc-name .fc-info .fc-tag(.fc-qr) .fc-from .fc-target · .route (RouteLine: .rt-rail .rt-fill .rt-stop.rt-a|.rt-b .rt-train, `--p` = progress,
   .rt-change = square station) · .fc-overrides .fc-opt-chip .fc-opts .fc-tasks .fc-task .fc-quality .fc-details .fc-warn .fc-error · .fc-more + .fc-menu (every
   small menu, MoreMenu) · .fc-progress .fc-bar .fc-pct
6. `settings drawer` + `settings fields` — .drawer-overlay(z100) .drawer(z101, right sheet) .drawer-head · .settings-panel .sp-intro .sp-section .sp-sec-title
   .sp-grid .sp-field .sp-label .sp-val .sp-hint .sp-check
7. `home: "I have a ___ file" as a route map` — .fx .fx-q .fx-kinds .fx-kind .fx-find .fx-search .fx-subs .fx-body · .rm (`--from` = the trunk) .rm-branch(.rm-own
   .rm-first) .rm-turn (the station where you change) .rm-name .rm-stops .rm-stop(.on), geometry from `--rm-w` / `--rm-y`; ≤760 the line runs down ·
   .fx-detail .fx-needs .fx-tasks .fx-ins(.hit) .fx-hits .fx-none .fx-all .fx-table-wrap .fx-table .sr-only · home Continue: .recent .recent-list .recent-pj ·
   **.k-tile** (a kind of file or project as a tile in its line's colour) · .chip
8. `editors (shared shell)` — .editor-overlay(z110) .editor .editor-wide .ed-head .ed-title .ed-toolbar .ed-preview .media-preview.mp-video|.mp-audio .gif-preview
   .ed-controls .ed-row .ed-grid .ed-input .ed-foot .ed-hint · dual range: .dual .dual-track(**touch-action:none**) .dual-fill .dual-handle .dual-labels ·
   image editor: .ed-options (**nowrap fixed-height scroller: the canvas must never move**) .opt-tool .opt-spacer .tool-btn .tb-* .swatches .cp-* (ColorPicker)
   .ie-layout .ie-gutter .split-gutter(.h) .ie-viewport .ie-inner .ie-canvas2(**touch-action:none**) .zoom-float .layers-panel .layer-* .lp-* .hist-item · .canvas-modal
   .preset-grid · gif editor: .gif-transport .play-btn .strip .thumb(.active .dim) .cap-panel .cap-row
9. `pdf editor` — .pdf-tools (the whole document) · .pdf-selbar(.on) .pdf-sel-n .pdf-acts .pdf-act (the picked pages; keeps its height without a selection) · .pdf-body
   .pdf-grid .pdf-page(.sel .dragging .over-before .over-after) .pdf-thumb .pdf-badge .pdf-page-foot .pdf-check .pdf-from (letter of the file it came from) .pdf-num .pdf-ins ·
   .pdf-preview* .pdf-zoom(z140) .pdf-note-* · .pdf-wm* .pdf-export .pdf-x-* · .pw-modal
10. `doc editor` — .doc-mdbar .mdb-btn .md-pop .doc-body textarea.doc-source .doc-preview(always light) .doc-prose · `sheet editor` — .sheet-tabs .sheet-grid .sh-corner
11. `qr tool` — .qr-tool .qr-tabs .qr-make .qr-form .qr-sec .qr-tpl .qr-color-chip .qr-preview .qr-canvas .qr-actions .qr-read .qr-drop .qr-result
12. `studio` — .app.studio-mode (full width only while a project is open) .studio .st-bar .st-back .st-type .st-name .st-saved .st-download(.st-download-more) .st-more .st-job ·
    .st-body .st-assets .asset-row .asset-icon .asset-text .asset-used .asset-do · .start-panel .start-takes .start-line (circle → square) .start-becomes .st-misfit
    .st-drop-say · .start-ask .start-option · mixer timeline: .tl-scroll .tl-inner .tl-row .trk-head(**172px = HEAD_W**) .tl-ruler .lane(**72px = LANE_H**) .clip(`--c` by
    :nth-child) .clip-edge .playhead · project launcher: .st-launcher .np .np-drop .pj-uses .pj-use .pj-first .pj-explain · .pj-layout .pj-side .pj-rail .pj-f .pj-store
    .pj-group .pj-grid|.pj-list .pj-card .pj-thumb .pj-name .pj-meta .pj-backup .pj-trash .pj-empty · project workspace: .ie-inline-wrap .editor.ie-inline .vw* ·
    small dialogs: .mini-modal .confirm-msg .meta-list · .info-i .tip-pop(z300)
13. `footer`, `pwa / app shell` — .install-card(z95) .m-tabbar(≤640) .drawer-lang
14. `shared motion` — `rise` (**end frames MUST be `transform:none`** — invariant 17)
15. `responsive & motion` — the mobile layer (below) · `micro-interactions` — :active, focus-visible, .drop-hot, modalPop, `prefers-reduced-motion`
16. `size pictures` — .size-compare(.sc-smaller .sc-larger .sc-same) .sc-track .sc-bar .sc-target .sc-num · .meter(`--meter-c`, .mt-warn)

## Responsive architecture (all breakpoints, why)

| Query | What |
|---|---|
| app-mode: `≤760px, OR ≤540px tall, OR coarse+≤920px` (= APP_MQ in ProjectWorkspace.tsx) | .st-body + .vw-top collapse to `minmax(0,1fr)` — NEVER bare `1fr`: min-content of wide workspaces (mixer/pdf) blows the track past the screen, and the rule must repeat `.st-body:has(.st-assets.collapsed)` or the desktop max-content collapse template outranks it; rows are pinned `auto minmax(0,1fr)` (default auto rows + align-content stretch handed half the leftover height to the fit-content assets row → dead band above the editor); collapsed assets head shows the count/size again (desktop hides it); .split-gutter hidden; pdf-body + doc-body stack; **.studio → height:auto (page scrolls like a normal mobile page)**; .st-assets max-height 30vh; inline .layers-panel 32vh |
| `≤720px` OR `≤540px tall` OR coarse-pointer ≤920 (image editor) | **.layers-panel → fixed bottom sheet** (translateY 105% ↔ .open, z130, 62dvh) + .lp-scrim (z129) + .lp-fab shown (toggle lives in ImageEditor.tsx panelOpen state); inline .ie-viewport bumps to 56vh |
| `≤640px` OR `≤540px tall` OR coarse-pointer ≤920 (image editor) | `.editor-overlay > .editor:has(.ie-layout)` → **100dvh GRID, paint-app style** (short-viewport variant also resets overlay padding, editor max-width/height/radius, hides .ie-gutter): areas 'head head'/'rail canvas'/'rail options'/'foot foot', 50px left column; `.ed-toolbar` = vertical scrolling tool RAIL, `.ed-options` thin bottom strip, `.kbd-hints` hidden; .ie-viewport flex + .ie-inner margin:auto centers the canvas |
| app-mode (inline image editor) | `.editor.ie-inline:has(.ie-layout)` → same rail grid (no head row) + `position:relative`; the rail is `position:absolute; inset:0` in its own grid area so its ~900px content never sizes the grid row (the old vh cap did but ended the border mid-air) and it always runs exactly canvas+options tall; `.ie-layout`/`.ie-vpwrap`/`.ie-viewport` height:100%, viewport `display:flex` + `.ie-inner{margin:auto}` centers the canvas (same as the modal); both app rails: bottom mask-image fade + 26px bottom padding = scroll hint |
| `≤640px` OR `≤540px tall` OR coarse-pointer ≤920 (gif/video modals) | `.editor:has(.gif-preview)` / `:has(.mp-video)` → 100dvh flex column: preview flexes to own the screen, transport + film strip / trim stay pinned, `.ed-controls` scrolls in place (26vh gif / 44vh video cap); audio keeps the plain sheet |
| app-mode (studio focus) | `.st-focus-btn` shows (hidden on desktop); `.studio.st-focus` hides `.st-assets`+`.split-gutter`, `body:has(.studio.st-focus)` hides `.topbar`/`.m-tabbar`/`.footer` — workspace owns the screen; `.studio.st-focus` gets a REAL `height` of exactly 100dvh (not just min-height — WebKit doesn't stretch flex children from min-height alone) + padding-top `14px + env(safe-area-inset-top)` (the hidden topbar carried the notch padding); the app gutter is zeroed for every project type. The bar hosts everything: `.st-fab` (assets toggle, 38px bar button + `.st-fab-n` badge), `.st-download` and the project menu; the editors' `.ed-foot` is display:none, `.st-back-txt` + the bar spacer hidden, `.st-name` flexes. Bottom is clear → `.st-main` padding-bottom 10px+safe (0+safe full-bleed). **Every project type is FULL-BLEED in focus**: all inline editors shed the card (border/radius/shadow); the image grid keeps padding 0 with the frameless viewport (padding 10) and an options strip whose padding-bottom extends its background into the home-indicator inset; gif/pdf/doc editors get `padding: 4px 10px calc(10px + inset-bottom)`; doc scrolls whole (`overflow-y:auto`) but GIF and PDF are APP-STYLE pinned: gif preview YIELDS (`flex:0 0 auto; height:30vh` + `grid-template-rows:100%` + canvas max-height 100% — a flex:1 preview buried the settings with no scroll hint), transport = one swipeable row, strip pinned, `.ed-controls` takes the REST (`flex:1`, border-top, thin scrollbar, side padding clears the iOS back-swipe zone, and CSS scroll-shadows via local/scroll background-attachment that appear only while content hides past either end), editor `overflow:hidden`; pdf editor `overflow:hidden` with `.pdf-body` scrolling in place (toolbar + foot pinned); `.vw` gets `overflow-y:auto`; `.mixer`/`.vw` carry the same gutter + bottom inset; `.st-bar` keeps its own 12px gutter; `.st-main` padding-bottom 0. App-mode `.pdf-tools` is a nowrap swipeable row (scrollbar hidden, children flex-shrink 0) |
| app-mode (studio assets) | `.st-assets-toggle` chevron shows; `.st-assets.collapsed` keeps only the head row (phones start collapsed); `.editor.ie-inline .ed-foot .btn` compacted (export button) |
| `≤720px` (layers sheet) | **`.layers-panel.open` selector must ALSO match `.editor.ie-inline .layers-panel.open`** — the inline base selector is (0,3,0) and otherwise wins, leaving the sheet stuck off-screen; the open sheet is flex column with `.lp-colour`/`.lp-hist` ordered last so layer rows come first |
| `≤720px` OR `≤540px tall` OR coarse-pointer ≤920 | .ie-layout → 1 column (same condition as the layers sheet) |
| `≤640px` (phone) | .app gutter 16px; the sign stacks (words, then the drop area); .fl-actions wrap; a file card is one column (.fc-what, .fc-route, .fc-status, .fc-controls) + .fc-details 1col; `.st-bar` menus hang from the bar, not from their button; **modal editors become full-width sheets** (.editor-overlay padding 0, .editor 100% wide, radius 0, safe-area padding, 100dvh cap); .media-preview.mp-video 34vh; .ie-viewport/.ie-canvas 44vh + .layers-panel 240px; .ed-toolbar + .gif-transport wrap into rows (.ed-options stays a nowrap scroller on purpose); drawer + studio compact; **text/number inputs + selects → 16px font (iOS focus-zoom guard)**; .fp-preview 180px; .vw-preview 26vh |
| `≤640px` (app tabs) | `.m-tabbar` → fixed bottom grid ×3 (z95, safe-area padding); `.mode-nav` and `.bar-lang` hidden (tab bar owns mode switching; `.drawer-lang` shows the language buttons inside the settings page); `.app`/`.app.studio-mode` get padding-bottom clearance; `.st-note` + `.install-card` raised above the bar |
| `≤640px` (settings) | drawer → full-screen APP PAGE under the tab bar (z90/91, the 設定 tab toggles it like QR): flex column, head + `.drawer-bottom-close` pinned (close carries the 76px tab-bar clearance), ONLY `.settings-panel` scrolls |
| app-mode (toolbars) | **mobile-layer block** (must stay after the ≤640 `.ed-toolbar{flex-wrap:wrap}` or it loses the cascade): `.pdf-tools` / `.mixer .gif-transport` / `.doc-tools` / `.doc-mdbar` become nowrap swipeable rows (scrollbar hidden, children flex-shrink 0); `.md-pop` goes `position:fixed` above the tab bar (the strip's overflow would clip an absolute popover); `.vw-tabs` shows (video/audio pane switch, `.vw.vw-pane-*` hides the other pane); `.trk-head:not(.tl-corner)` is FORCED to 72px (= LANE_H) w/ compact name/buttons/gain — the coarse bumps grew it to ~90px and rows misaligned with their lanes |
| `@media (display-mode: standalone)` | installed PWA: `.footer` hidden; `.topbar` padding-top honors `env(safe-area-inset-top)` (22px desktop / 14px ≤640) |
| `@supports (height:100dvh)` | .studio/.st-launcher/.editor switch to dvh (mobile URL-bar resize) |
| `@media (hover:none)` | .lp-actions always visible; .clip-edge tinted; .kbd-hints/.dz-kbd hidden; .zf-xy (zoom-float cursor coords) hidden — no hover, no coords |
| `@media (pointer:coarse)` | .tool-btn 40px, dual-handle 22px, swatches 18px, clip-edge 14px, layer/track buttons enlarged, .btn min-height 40px, thumbs 56px, overscroll-behavior:contain on scrollers; .ed-options scrollbar hidden (swipe scrolls) |

Also: `body:has(.editor-overlay), body:has(.drawer-overlay) { overflow:hidden }` (scroll lock) ·
`.st-note` bottom uses `env(safe-area-inset-bottom)` · `body::before` = the strip under the iOS clock, always `--bar`, z200 · notch at the side: transparent side borders of `env(safe-area-inset-left/right)` on `.topbar`, `.app > main`, `.editor-overlay`, `.pdf-zoom`, `.drawer`; the bottom sheets use it as `left`/`right` · viewport meta has `viewport-fit=cover` (index.html) ·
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
   element wider than the viewport gets clipped by its own container).
