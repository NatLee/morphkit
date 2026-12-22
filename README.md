![MorphKit: convert and edit images, audio, video, PDFs and documents in your browser. Nothing is uploaded.](docs/images/cover.webp)

# MorphKit

[English](README.md) | [繁體中文](README.zh-TW.md)

[![Deploy to GitHub Pages](https://github.com/NatLee/morphkit/actions/workflows/deploy.yml/badge.svg)](https://github.com/NatLee/morphkit/actions/workflows/deploy.yml)
[![Live site](https://img.shields.io/badge/live-natlee.github.io%2Fmorphkit-ffcb05)](https://natlee.github.io/morphkit/)
![Vite + React + TypeScript](https://img.shields.io/badge/Vite%20%2B%20React%2018%20%2B%20TypeScript-15181c)
[![License: MIT](https://img.shields.io/badge/license-MIT-0b66b0)](LICENSE)

MorphKit is a file converter and a set of small editors that run entirely in your browser. Drop in
images, audio, video, PDFs or documents, pick an output format, and download the result — nothing is
uploaded, because there is no server. It is a static site, so it works on GitHub Pages as is and can be
installed as an app (PWA).

**Try it:** <https://natlee.github.io/morphkit/>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/start-en-dark.webp">
  <img alt="The MorphKit home page: the drop area, three projects to continue, and a route map of what a video can become, with MP3 chosen and what it lets you adjust" src="docs/images/start-en-light.webp">
</picture>

Converting works like changing trains: a round stop is where a file starts, a square one is where it changes to
another kind. Add files, and each one gets a row with its own trip: what it is, what it becomes, and how far it got.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/home-en-dark.webp">
  <img alt="Five files in the list: an image, a GIF and a note already converted, a PDF and an audio file waiting" src="docs/images/home-en-light.webp">
</picture>

## What it converts

![Images, audio, video, PDF and documents, with their input and output formats](docs/images/formats-en.webp)

## Features

**Converter**

- Batch conversion with overall progress, *Convert all*, *Download all (ZIP)* and *Merge to PDF*
  (every image and PDF in the list becomes one PDF).
- Images through the Canvas API with a quality slider; GIF ⇄ APNG keeps every frame, APNG keeps
  full transparency, GIF output keeps 1-bit transparency or flattens onto a colour.
- iPhone photos (HEIC / HEIF) open like any other image: convert them to JPG (the default), PNG, WEBP or
  PDF, read their text, or edit them. Browsers cannot decode HEIC themselves, so a decoder (libheif, about
  1.5 MB) is loaded from this site the first time you add one.
- Any image to an ICO icon (favicon) holding 16 – 256 px versions, each no bigger than the original,
  centred on a transparent square.
- Audio and video through [ffmpeg.wasm](https://ffmpegwasm.netlify.app/) (single-thread core, so no
  special server headers are needed), with 1–4 parallel workers. Tags and cover art are carried over
  where the target format supports them. Video goes to MP4, WEBM, MOV (what Apple's editors expect) or MKV
  — MP4, MOV and MKV all as H.264 + AAC. A video can also become any of the audio formats (MP3, WAV,
  OGG, FLAC, M4A); one without a sound track says so instead of failing vaguely.
- PDF pages to PNG / JPG / WEBP (one ZIP for multi-page files), PDF text to TXT / DOCX / Markdown / HTML,
  password-protected PDFs unlocked in memory.
- Documents through one sanitised-HTML pipeline: Word, PowerPoint, Markdown, HTML, text, CSV / TSV,
  Excel / ODS and JSON. PDF output embeds Noto fonts so the text stays selectable, including CJK.
- File details per type: dimensions, duration, bitrate, page count, word count, photo EXIF with GPS
  and a map link, and QR codes found inside images.
- **"I have a ___ file, to become…"** on the home page: pick the kind of file you have and a route map shows
  every format it can become, what each conversion needs first and what it lets you adjust. Pick one, choose
  your files, done. The usual jobs (such as "Add page numbers to a PDF", "Shrink a video under 25 MB" or
  "Image to text") are one click too. A search box finds extensions and jobs, and "All formats" shows the
  whole map as a table. Or add the file first: *Adjust* on its row suggests the three jobs most often done
  with that kind of file.
- **Continue**: when you have projects, the three you changed last are one click away on the home page.
- Paste with Ctrl+V: a file or screenshot joins the list, plain text becomes a new Markdown note.
- **Fit to a file size** for upload limits: pick a target (100 KB – 5 MB for images, 10 – 100 MB for
  video) and each image is squeezed under it (quality first, then dimensions), while MP4 / WebM get
  the bitrate that lands the clip under it. Sizes are decimal, so "500 KB" means 500,000 bytes and the
  result passes the limit however the site counts.
- **Text recognition (OCR)**: pull the text out of a photo or screenshot (image → TXT), and scanned PDF
  pages are read the same way when you export a PDF as TXT, Markdown, HTML or Word. Traditional and
  Simplified Chinese, Japanese, Korean and English. The engine and language data (about 4–8 MB) download
  only after you say yes, once, and stay in the browser; the files themselves never leave it.
- **Even loudness**: make every file land at the same level, −14 LUFS for streaming, −16 for podcasts
  or −23 for broadcast. It measures the sound first and then moves the whole level once, so nothing
  gets squashed; the sound of MP4 / WebM output is levelled too.
- **Sizes you can see**: every finished conversion draws the result against the original ("65% smaller",
  with the size target as a tick), the list adds up what the conversions saved, and the Projects
  page shows where the space goes, how much of the browser's allowance it is, and a countdown for
  each project in the trash.
- **Options per file**: *Adjust* lists the settings that change this file's own conversion (a size target for
  this video, loudness for that recording) and shows what differs from the defaults as chips you can
  remove. The drawer holds the defaults for new files.
- A settings drawer for image size caps, size targets and the text recognition language, audio
  bitrate / VBR / sample rate / channels / loudness, video CRF / size target / preset / resolution /
  frame rate, GIF frame rate and width, PDF render resolution and document page size.

**Editors** (open any file with *Edit*)

| Editor | What you can do |
|---|---|
| Image | Raster layers with opacity, blend modes and masks; pen / marker / highlighter, eraser, line, rectangle, ellipse, arrow, text, fill; crop, rotate, flip, resize; magic wand, rectangle and lasso selections; a full undo timeline |
| GIF / APNG | Film strip, play and step, per-frame delete / duplicate / reorder / delay, merge duplicate frames, trim, speed, reverse, boomerang, draggable captions, flatten transparency |
| PDF | Page grid with live preview; add pages from PDFs or images, blank pages, reorder, rotate, flip, draw on a page, sticky notes, watermark, find blank pages; export all or some pages with page numbers and smaller images, split to ZIP, AES-256 encryption |
| Document | Markdown with a formatting toolbar and live preview; Word and PowerPoint files edit as Markdown and are rebuilt on save |
| Spreadsheet | Grid editor for CSV / TSV / XLSX / XLS / ODS with sheet tabs, row and column insert / move / delete and sorting |
| Audio / video | Trim with a two-handle timeline, volume, speed, rotate, mute or replace the audio track |

**Projects** (called Studio until November 2026) are for putting several files together, and for work you come back to: contracts and scans merged into one PDF, a podcast episode, a poster, a video with new music.

- **Open anything as a project**: every file on the home page can, from its ⋯ menu, or the whole list at once. With several and you choose: all in one project, or one each.
- **Everything goes in**: drop, paste or add files at any time. A PDF project takes PDFs, photos, Word files and spreadsheets and joins them in order; an audio project gives each recording its own track and can line them up one after another. An empty project lists what goes in and what each file becomes; a file it has no use for is named, with the project it belongs in.
- **It saves itself.** There is no save button: pages, layers, captions and tracks are still there when you come back, and your original files stay untouched.
- **One download button** with every format the home page can make from the result: a PDF project also downloads as PNG, Word or text, a mix as MP3 or FLAC, a video as GIF.

![An open PDF project: the files on the left, the joined pages in the middle, and the download button with its list of formats](docs/images/project-en.webp)

There are seven kinds: audio (a multi-track mixer with recording), image, GIF, video, PDF, text and sheet. They are kept in this browser (IndexedDB) and the page says so, with how much space they take. Back up the ones that matter as a ZIP; drop the ZIP on the page to get the project back, here or on another computer. Each project shows whether its latest state is backed up, and a deleted one waits 30 days in a trash.

![The Projects page: New project and a search box at the top, a rail of project types with the space each takes and not backed up, and the projects in date sections with their backup state](docs/images/projects-en.webp)

**QR tool** makes codes for URLs, text, Wi-Fi, contacts and email (colours, size, quiet zone, error
correction, centre logo; PNG or SVG) and reads them from images, the clipboard or the camera.

The interface comes in English, 繁體中文 and 日本語, with light, dark and follow-the-system themes.

![Six editors: image, PDF, GIF, document, QR and a project workspace](docs/images/editors-en.webp)

It is built for phones too — the project filters become a row of chips and the projects rows, and the editors switch to a full-screen, app-style layout:

<img alt="MorphKit on a phone: home screen with Continue and the format panel, the projects, and an open PDF project" src="docs/images/mobile-en.webp" width="720">

## Run it locally

You need Node.js 22.13 or newer (CI uses the major version in `.nvmrc`).

```bash
git clone https://github.com/NatLee/morphkit.git
cd morphkit
npm ci
npm run dev        # dev server with hot reload
```

Other scripts:

```bash
npm test           # unit tests (Vitest + jsdom)
npm run build      # type-check, then build the static site into dist/
npm run preview    # serve dist/ locally, with the service worker
```

The service worker only registers in production builds, so use `npm run preview` when you want to
test the installable app or the offline shell.

## Deploy to GitHub Pages

The site is plain static files built with `base: './'`, so it works under any repository name.

1. Fork or push the repository to GitHub.
2. In **Settings → Pages → Build and deployment**, set **Source** to **GitHub Actions**.
3. Every push to `main` runs the tests, builds and deploys (`.github/workflows/deploy.yml`).
   The tests live in `.github/workflows/ci.yml`; pull requests run that workflow on its own, without deploying.

## What stays on your machine

Your files never leave the browser. The app does make a few network requests:

- the ffmpeg core (~31 MB) from unpkg, the first time you convert audio or video;
- Noto font subsets from Google Fonts when a document is turned into a PDF with selectable text
  (if that fails, the PDF falls back to rendered pages);
- the text recognition engine and language data (about 4–8 MB) from jsDelivr, the first time you
  read text from an image or a scanned PDF, and only after you agree in a dialog;
- the interface fonts (Barlow and Chakra Petch) from Google Fonts.

The HEIC decoder (about 1.5 MB) comes from this site itself, the first time you add an iPhone photo.

## Known limitations

- Browser memory tops out around 1.8–2 GB; bigger files fail, and the app warns before you try.
- ffmpeg.wasm is 5–20× slower than native ffmpeg; WEBM (VP8) encoding is especially slow.
- Animated images are decoded up to 300 frames; longer GIFs are cut off.
- PDF → TXT / DOCX / Markdown / HTML reads the text layer; pages without one (scans) are read with
  OCR. That gives plain text only: tables, columns and fonts are not rebuilt, small or blurry print
  comes out with mistakes, and there is no "searchable PDF" output yet.
- Canvas WEBP export does not work in older Safari; copying results to the clipboard needs HTTPS.
- A video size target needs the clip's length, which comes from the browser. For a file the browser
  cannot play (some AVI / WMV / FLV), the row asks you to turn the target off instead of guessing.

## Working on the code

`npm test` and `npm run build` must pass (CI runs both on every pull request). Run
`npm run check:context` as well when you touch the structure of the code.

The code base comes with a written map, for people and coding assistants alike. Start with
`CLAUDE.md`, then open the map for the part you are changing:

| Document | What it covers |
|---|---|
| [`CLAUDE.md`](CLAUDE.md) | Commands, one line on every file in `src/`, the invariants (each one guards against a regression that really happened) and the design language |
| [`docs/claude/app-shell.md`](docs/claude/app-shell.md) | The converter: app state, how a conversion is routed, file cards, the settings drawer, small components |
| [`docs/claude/editors.md`](docs/claude/editors.md) | The image, GIF / APNG, PDF and document editors |
| [`docs/claude/studio.md`](docs/claude/studio.md) | Projects (the code still calls this part Studio), the audio mixer and video projects |
| [`docs/claude/libs.md`](docs/claude/libs.md) | Everything in `src/lib/`: ffmpeg arguments, formats, settings, PDF, documents, QR codes, translations |
| [`docs/claude/styles.md`](docs/claude/styles.md) | The sections of `styles.css`, the themes and the phone layout |
| [`docs/claude/README.md`](docs/claude/README.md) | How the maps are organised and kept up to date |
| [`.claude/skills/`](.claude/skills/) | Step-by-step recipes for adding a converter setting or an output format |

`npm run check:context` fails when a map names a file, function or CSS class that no longer exists,
when a file in `src/` has no line in `CLAUDE.md`, or when the three interface languages have
different keys. Update a map in the same commit as the code it describes.

The README pictures are in [`docs/images/`](docs/images/). The screenshots come from a script that drives the app
in headless Edge; they were last taken on 2026-12-23, after the redesign. [`cover.html`](docs/images/cover.html) is
the source of the cover and says how to render it again.

## License

[MIT](LICENSE). Use it, change it, host your own copy; keep the copyright notice.

The HEIC decoder is [libheif](https://github.com/strukturag/libheif) (built by
[libheif-js](https://github.com/catdad-experiments/libheif-js)), licensed under the LGPL-3.0. It ships as its own
files (`assets/libheif-*.js` and `.wasm`) that load only for HEIC photos, so you can swap in your own build.
