# Compressify

Free image and video compression studio that runs entirely in the browser. Compress, convert and
resize images and videos without uploading anything: there is no backend, no account and no paid API.

Built with Angular 21, PrimeNG 21 (MIT), Tailwind CSS 4, SCSS, Angular Signals, the Canvas API in Web Workers
and FFmpeg.wasm. The layout, design tokens and shell components are adapted from the `applayout`
reference project (see [docs/LAYOUT-REFERENCE.md](docs/LAYOUT-REFERENCE.md)).

## Run it

```bash
npm install
npm start          # ng serve → http://localhost:4200
npm test           # unit tests (Vitest, via scripts/ng-test.mjs: works around a Windows drive-letter bug)
npm run build      # production build → dist/compressify/browser
```

The production build is a static site: serve `dist/compressify/browser` from any web server with an
SPA fallback to `index.html`. The FFmpeg core (`vendor/ffmpeg/`, about 31 MB) is copied from
`node_modules` at build time and served by the app itself, so no CDN is involved.

### Why Angular 21 and PrimeNG 21 (free, MIT)

From version 22, PrimeNG and PrimeIcons are under the PrimeUI licence. PrimeNG 22 needs a license key
and shows an "Invalid PrimeUI License" badge without one. To stay free with no key, Compressify uses
the last MIT releases, and Angular 21 because PrimeNG 21 requires it:

| Package | Version | Licence |
| --- | --- | --- |
| `primeng` | 21.1.10 (pinned) | MIT |
| `@primeuix/themes` | 2.0.3 (pinned) | MIT |
| `primeicons` | 7.0.0 (pinned) | MIT |
| `@angular/*` | 21.2.x | MIT |

These three Prime packages are pinned to exact versions on purpose. Before upgrading any of them, read
the `LICENSE.md` inside the new version. PrimeNG 22+, PrimeIcons 8+ and `@primeuix/themes` 3+ are not
MIT. Angular 21 is supported until about May 2027. After that, either get a free PrimeUI Community
License key (https://primeui.dev/licenses/community) and move to Angular/PrimeNG 22+, or switch UI
library.

### Theme and language

- The brand colour is `#2a8f06` (`DEFAULT_PRIMARY` in
  [src/app/core/config/theme.config.ts](src/app/core/config/theme.config.ts); keep `_tokens.scss`,
  `index.html` and `public/favicon.svg` in sync when changing it).
- The theme picker (header palette button: colour, dark mode, top/side layout) appears **only in local
  development** (`npm start`). Production builds (`npm run build`) hide it and ignore any saved
  choice, so everyone sees the brand colour, light mode and the top layout. The switch is
  `themeCustomizer` in [app-options.config.ts](src/app/core/config/app-options.config.ts).
- English and Khmer: one-click EN/KM toggle in the header; texts in `public/i18n/en.json` and
  `km.json` (a unit test keeps both files in sync).

## Modules

| Route | What it does |
| --- | --- |
| `/dashboard` | Getting started, lifetime totals, all tools, recent activity |
| `/image/compress` | JPEG/PNG/WebP/AVIF compression with presets or custom quality, max size and target file size |
| `/image/convert` | Convert to JPEG, PNG, WebP or AVIF (when the browser can encode it), with a background for transparency |
| `/image/resize` | Fit within, crop to an exact size or scale by percentage; common size presets |
| `/video/compress` | H.264/AAC MP4 with presets or custom CRF, resolution, frame rate, speed and audio |
| `/video/convert` | MP4, WebM (VP9), MOV, MKV, animated GIF or MP3; optional fast stream copy |
| `/batch` | Mixed images and videos with one preset per kind; ZIP download |
| `/settings` | General defaults, about & privacy (theme picker: header, local development only) |

Every tool offers drag and drop (including folders), click/keyboard browsing and pasting; per-file
progress; original vs result preview (before/after slider or side by side); size, % saved and
dimensions; retry, stop, "apply new settings"; single download or all as a ZIP.

## How compression works

- **Images** are decoded and re-encoded with the Canvas API in a pool of Web Workers
  (`OffscreenCanvas`), with a main-thread fallback. Large reductions are scaled in halving steps for
  sharpness, EXIF orientation is applied and metadata such as GPS is dropped. A target file size is
  reached by binary-searching the quality.
- **PNG** files are compressed with a built-in colour quantizer (median cut + Floyd–Steinberg dithering)
  and an indexed PNG writer, like pngquant/TinyPNG. Canvas alone can only write 32-bit lossless PNGs.
- **Videos** run through FFmpeg.wasm, loaded only when the first video job starts. Input files are
  mounted with WORKERFS so they are not copied into WebAssembly memory, temporary files are deleted
  after every job and the engine unloads after a minute of inactivity.
- If a "compressed" file would be larger than the original (already optimised input), the original is
  kept (configurable).

Details: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Project structure

```
src/app
├── core/       Shell infrastructure from applayout: config (menus, tools, options), layout/theme/i18n services
├── layout/     Shell components from applayout + the header activity panel
├── media/      Processing domain (no UI): job queue, image engine + worker, video engine, presets, ZIP, PNG
├── shared/     Reusable UI: media workspace, dropzone, job list, compare slider, preview dialog, pickers, pipes
└── features/   One folder per module: a page (settings form) and a root store (settings + job queue)
```

### Adding a tool

1. Write the processing in `media/` (e.g. a method on `ImageJobsService` returning a `ProcessedOutput`).
2. Create `features/<tool>/<tool>.store.ts`: a `persistedSignal` for its settings and a queue from
   `ToolQueueFactory.create({ id, label, route, accepts, optionsKey, process })`.
3. Create the page: `<app-media-workspace [queue]="store.queue" …>` with an
   `<app-settings-panel settings>` form inside.
4. Register the route in `app.routes.ts`, the menu item in `core/config/menu.config.ts`, the tile in
   `core/config/tools.config.ts`, and the texts in `public/i18n/en.json`.

## Limits

- Images up to 200 MB and 16,384 px per side (browser canvas limit). Animated GIFs become still images.
- Videos up to 2 GB (FFmpeg.wasm is 32-bit). Encoding is single-threaded in the browser and much
  slower than a desktop encoder, roughly real-time for 720p H.264 on a modern laptop; WebM/VP9 is slower.
- AVIF output depends on the browser (Chrome currently cannot encode AVIF through the canvas).
- Originals in containers the browser cannot play (e.g. some MKV/AVI) still convert, but the preview
  can only play the result.

## Verification

- 74 unit tests (Vitest): queue scheduling and cleanup, PNG quantizer and encoder (decoded back and
  compared), resize geometry, FFmpeg command builders, presets, ZIP writer, formatting.
- End-to-end in Chrome against the production build: JPEG −61% (luma PSNR 45 dB), PNG −57%, WebP −74%,
  resize and convert; video 9.6 MB → 1.05 MB (6 s 720p), GIF, MP3 and MKV stream copy; batch of mixed
  files; ZIP extracted with Windows' built-in extractor.

## Licences

- Compressify source: yours.
- `@ffmpeg/core` (the FFmpeg WebAssembly build with x264) is **GPL-2.0-or-later**. Distributing the app
  with it means complying with the GPL for that component (keep its licence notice and make its source
  available, e.g. by linking to the ffmpeg.wasm project). `@ffmpeg/ffmpeg` is MIT.
- PrimeNG 21.1.10, `@primeuix/themes` 2.0.3 and PrimeIcons 7.0.0 are MIT (see
  [Why Angular 21 and PrimeNG 21](#why-angular-21-and-primeng-21-free-mit)).
