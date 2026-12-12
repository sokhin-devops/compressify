<div align="center">

# 🗜️ Compressify

**Free image & video compression studio that runs entirely in your browser.**
Compress, convert and resize — nothing is uploaded, no account, no paid API.

<a href="https://compressify.sokhin.site/"><img src="https://img.shields.io/badge/Live_demo-compressify.sokhin.site-2a8f06?style=for-the-badge&logo=googlechrome&logoColor=white" /></a>

![Angular](https://img.shields.io/badge/Angular_21-DD0031?style=flat-square&logo=angular&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![PrimeNG](https://img.shields.io/badge/PrimeNG_21-0C3D5E?style=flat-square)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![WebAssembly](https://img.shields.io/badge/FFmpeg.wasm-654FF0?style=flat-square&logo=webassembly&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-74_tests-6E9F18?style=flat-square&logo=vitest&logoColor=white)

<!-- Add a screenshot: save it as docs/screenshot.png and uncomment the next line -->
<!-- <img src="docs/screenshot.png" alt="Compressify screenshot" width="860" /> -->

</div>

---

## ✨ Highlights

- 🔒 **Private by design** — every file is processed locally; there is no backend.
- 🖼️ **Images** — JPEG, PNG, WebP and AVIF compression, conversion and resizing, with a target-file-size mode.
- 🎬 **Videos** — H.264/AAC MP4, WebM (VP9), MOV, MKV, animated GIF or MP3 via FFmpeg.wasm.
- ⚡ **Fast** — image work runs in a pool of Web Workers (OffscreenCanvas); FFmpeg loads only when needed.
- 🧪 **TinyPNG-style PNGs** — custom colour quantizer (median cut + Floyd–Steinberg dithering) and indexed PNG writer.
- 🔍 **Before/after compare** — slider or side-by-side preview, size saved, dimensions.
- 📦 **Batch friendly** — drag & drop folders, paste, per-file progress, download all as ZIP.
- 🌏 **English & Khmer** — one-click language toggle.

## 📈 Real results

Measured end-to-end in Chrome against the production build:

| Input | Result |
|---|---|
| JPEG | **−61%** (luma PSNR 45 dB) |
| PNG | **−57%** |
| WebP | **−74%** |
| Video (6 s, 720p) | **9.6 MB → 1.05 MB** |

## 🧰 Tools

| Route | What it does |
|---|---|
| `/image/compress` | JPEG/PNG/WebP/AVIF compression with presets, custom quality, max size or target file size |
| `/image/convert` | Convert to JPEG, PNG, WebP or AVIF, with a background colour for transparency |
| `/image/resize` | Fit within, crop to exact size or scale by percentage; common size presets |
| `/video/compress` | H.264/AAC MP4 with presets or custom CRF, resolution, frame rate, speed and audio |
| `/video/convert` | MP4, WebM (VP9), MOV, MKV, animated GIF or MP3; optional fast stream copy |
| `/settings` | Defaults, about & privacy |

## ⚙️ How it works

- **Images** are decoded and re-encoded with the Canvas API in Web Workers, with a main-thread fallback. Large reductions are scaled in halving steps for sharpness, EXIF orientation is applied, and metadata such as GPS is removed. A target file size is reached by binary-searching the quality.
- **Videos** run through FFmpeg.wasm, loaded on the first video job. Inputs are mounted with WORKERFS (no copy into WebAssembly memory), temp files are deleted after each job, and the engine unloads after a minute of inactivity.
- **Never worse** — if the "compressed" file would be larger than the original, the original is kept (configurable).

More detail in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## 🚀 Getting started

```bash
npm install
npm start        # http://localhost:4200
npm test         # unit tests (Vitest)
npm run build    # static build → dist/compressify/browser
```

The production build is a static site: serve `dist/compressify/browser` from any web server with an SPA fallback to `index.html`. The FFmpeg core (~31 MB) is bundled and served by the app itself — no CDN involved.

## 🗂️ Project structure

```text
src/app
├── core/      Config (menus, tools, options), layout / theme / i18n services
├── layout/    Shell components + header activity panel
├── media/     Processing domain (no UI): job queue, image & video engines, presets, ZIP, PNG
├── shared/    Reusable UI: workspace, dropzone, job list, compare slider, preview, pickers
└── features/  One folder per tool: page + root store (settings & job queue)
```

<details>
<summary><b>➕ Adding a new tool</b></summary>

1. Write the processing in `media/` (e.g. a method on `ImageJobsService` returning a `ProcessedOutput`).
2. Create `features/<tool>/<tool>.store.ts` with a `persistedSignal` for settings and a queue from `ToolQueueFactory.create({ id, label, route, accepts, optionsKey, process })`.
3. Create the page: `<app-media-workspace [queue]="store.queue">` with an `<app-settings-panel settings>` form inside.
4. Register the route in `app.routes.ts`, the menu item in `core/config/menu.config.ts`, the tile in `core/config/tools.config.ts`, and texts in `public/i18n/en.json`.

</details>

<details>
<summary><b>🎨 Theme & language</b></summary>

- Brand colour `#2a8f06` (`DEFAULT_PRIMARY` in `src/app/core/config/theme.config.ts`; keep `_tokens.scss`, `index.html` and `public/favicon.svg` in sync).
- The theme picker (colour, dark mode, top/side layout) appears only in local development; production builds use the brand colour, light mode and top layout. Toggle via `themeCustomizer` in `app-options.config.ts`.
- English and Khmer texts live in `public/i18n/en.json` and `km.json`; a unit test keeps them in sync.

</details>

<details>
<summary><b>📌 Why Angular 21 + PrimeNG 21</b></summary>

From version 22, PrimeNG and PrimeIcons moved to the PrimeUI licence, which requires a key. To stay free, Compressify pins the last MIT releases:

| Package | Version | Licence |
|---|---|---|
| `primeng` | 21.1.10 (pinned) | MIT |
| `@primeuix/themes` | 2.0.3 (pinned) | MIT |
| `primeicons` | 7.0.0 (pinned) | MIT |
| `@angular/*` | 21.2.x | MIT |

Read the `LICENSE.md` of any new version before upgrading. Angular 21 is supported until about May 2027; after that, use a free [PrimeUI Community License](https://primeui.dev/licenses/community) with Angular/PrimeNG 22+, or switch UI library.

</details>

## ⚠️ Limits

- Images up to **200 MB** and **16,384 px** per side (browser canvas limit). Animated GIFs become still images.
- Videos up to **2 GB** (FFmpeg.wasm is 32-bit). Encoding is single-threaded — roughly real-time for 720p H.264 on a modern laptop; WebM/VP9 is slower.
- AVIF output depends on browser support.
- Inputs the browser can't play (some MKV/AVI) still convert, but only the result can be previewed.

## ✅ Testing

**74 unit tests** (Vitest) cover queue scheduling and cleanup, the PNG quantizer and encoder (decoded back and compared), resize geometry, FFmpeg command builders, presets, the ZIP writer and formatting.

## 📄 Licences

- `@ffmpeg/core` (FFmpeg WebAssembly build with x264) is **GPL-2.0-or-later** — distributing the app means keeping its licence notice and making its source available (e.g. by linking to the [ffmpeg.wasm](https://github.com/ffmpegwasm/ffmpeg.wasm) project). `@ffmpeg/ffmpeg` is MIT.
- PrimeNG 21.1.10, @primeuix/themes 2.0.3 and PrimeIcons 7.0.0 are MIT.

---

<div align="center">

Designed, built and run by **[Sing Sokhin](https://portfolio.sokhin.site)** · [GitHub](https://github.com/sokhin-devops) · [LinkedIn](https://www.linkedin.com/in/sing-sokhin-a06202302)

</div>
