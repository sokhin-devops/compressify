# Compressify architecture

Compressify is a client-only Angular application. Every file is decoded, processed and encoded in the
user's browser; nothing is uploaded, there is no backend, no account and no paid API.

```
src/app
├── core/        Shell infrastructure from the applayout reference (config, layout state, theme, i18n)
├── layout/      Shell components from the reference + the header activity indicator
├── media/       Processing domain. Plain TypeScript and services, no UI
├── shared/      Reusable UI (dropzone, job list, compare slider, …) and pipes
└── features/    One folder per module; each page = settings form + shared workspace
```

The dependency direction is `features → shared → media → core`. `media/` never imports UI code, so the
engines can be unit-tested without components.

## 1. Shell and navigation (`core/`, `layout/`)

Reused from `applayout` (see [LAYOUT-REFERENCE.md](LAYOUT-REFERENCE.md)). Compressify only supplies
configuration:

- `core/config/menu.config.ts`: Image (Compressor, Converter, Resizer), Video (Compressor,
  Converter). Settings opens from the header gear, like the reference.
- `app.routes.ts`: every page is lazy-loaded and declares its title and breadcrumb in route `data`.
  Tools are switched from the main menu (the Image and Video dropdowns); there is no sub-tab bar.
- `layout/activity-indicator`: replaces the reference's demo notifications with live processing
  activity across all tools (running and queued jobs, video engine download progress).

## 2. Processing domain (`media/`)

### Jobs and queues (`media/queue`)

- `MediaJob`: one input file with its status (`queued → processing → done | error | cancelled`),
  progress, thumbnail and result (blob, object URL, size, dimensions).
- `JobQueue`: signal-based store and scheduler. It holds the job list, runs jobs with **per-kind
  concurrency** (images in parallel up to the worker pool size, videos one at a time), supports
  start, pause, cancel, retry, re-apply settings, remove and clear, and **revokes object URLs**
  whenever a result or job is discarded. It records the options signature each job was processed
  with, so the UI can offer "Apply new settings" when settings change afterwards.
- `summarizeJobs()`: pure totals (original bytes, output bytes, saved %, overall progress).
- Each tool owns one queue in a root-provided store, so work continues while the user navigates and
  the header activity indicator can show it.

### Image engine (`media/image`)

- `image.worker.ts` runs in a **Web Worker pool** (`ImageEngineService`, size from settings, default
  `hardwareConcurrency − 1`, max 4). If `OffscreenCanvas` is unavailable it falls back to the main
  thread with the same encoder code.
- `image-encoder.ts` (shared by worker and fallback): decode with `createImageBitmap` (EXIF orientation
  applied), compute the output size, downscale in halving steps for sharp results, flatten
  transparency for JPEG, encode with the **Canvas API** (`convertToBlob`). With a target size it
  binary-searches the quality.
- **PNG** is compressed with a built-in quantizer (`png-quantizer.ts`: median cut on a 5-bit RGBA
  histogram + Floyd–Steinberg dithering) and an indexed PNG writer (`png-encoder.ts`, deflate via the
  browser's `CompressionStream`). Canvas alone can only write lossless 32-bit PNGs, which are often
  larger than the input.
- Thumbnails for the job list are produced by the same workers, so the UI never decodes full-size
  photos just to show a preview.
- `CapabilitiesService` detects which formats the browser can encode (WebP, AVIF) and hides the rest.

### Video engine (`media/video`)

- `VideoEngineService` **lazy-loads FFmpeg.wasm** (`import('@ffmpeg/ffmpeg')`) only when a video job
  starts. The single-threaded core (~31 MB) is **self-hosted** under `vendor/ffmpeg/` (copied from
  `node_modules` at build time) rather than fetched from a CDN, and downloaded with progress
  reporting; the browser caches it afterwards.
- Input files are mounted with **WORKERFS**, so FFmpeg reads the `File` directly instead of copying it
  into wasm memory (falls back to `writeFile` if mounting fails). Temporary files are deleted after
  every job, and the engine is terminated after a period of inactivity to release wasm memory.
- `ffmpeg-args.ts` builds the command lines as pure functions (unit-tested): H.264/AAC MP4 with CRF,
  even-dimension scaling that never upscales, optional FPS cap and audio bitrate; WebM (VP9/Opus),
  MOV, MKV, GIF (palettegen/paletteuse), MP3, and stream copy for fast remuxing.
- Progress comes from FFmpeg's `time=` log lines against the probed duration. Cancelling terminates
  the FFmpeg worker immediately.

### Cross-cutting services

| Service | Responsibility |
| --- | --- |
| `ImageJobsService`, `VideoJobsService` | Turn a tool's settings into engine calls and output files (names, "keep the original if larger"); shared by the tool pages |
| `ToolQueueFactory` | Creates a tool's `JobQueue` wired to preferences (concurrency, auto-start, size limits), thumbnails/probing, the activity indicator and the tab session |
| `CapabilitiesService` | Detects encodable formats (WebP, AVIF), workers, OffscreenCanvas, WebAssembly, CPU threads |
| `PreferencesService` | Persisted app settings: auto-start, keep the original when the output is larger, file-name suffix, parallel image jobs, unloading the idle video engine |
| `JobSessionService` | Keeps every tool's list (inputs, results, status) for the life of the browser tab, so a reload restores it and restarts interrupted work; see [Tab session](#tab-session) |
| `DownloadService` | Saves one file, or all results as a ZIP (`zip.ts`: store-only writer, no dependency, streaming CRC-32) |
| `ActivityService` | Aggregates registered queues for the header indicator |

## 3. Shared UI (`shared/`)

| Component | Purpose |
| --- | --- |
| `app-media-workspace` | The common tool page body: dropzone, toolbar (start, pause, apply new settings, download all, clear), summary, job list and preview dialog. Pages project their settings form into `[settings]` |
| `app-file-dropzone` | Drag and drop, click/keyboard browse, paste; filters by accepted types |
| `app-job-list` | Rows with thumbnail, sizes, % saved, progress, status and actions |
| `app-savings-summary` | Totals for the current queue |
| `app-compare-slider` | Accessible before/after slider for images |
| `app-preview-dialog` | Original vs result preview (slider or side by side for images, two players for video) |
| `app-preset-picker` | Radio cards for quality presets and output formats |
| `app-settings-panel`, `app-slider-field`, `app-image-format-select` | Building blocks of the tool settings forms |
| `app-engine-status` | Video engine state, download progress and "download now" |
| `fileSize`, `duration` pipes | Locale-aware formatting |

Kept from the reference: `app-page-toolbar`, `app-empty-state`, `app-stat-card`, `app-loader`,
`ConfirmDeleteService`.

## 4. Features (`features/`)

Each feature is a lazy page plus a root store (`*.store.ts`) holding its persisted options and its
`JobQueue`. Pages contain only form controls; processing happens in `media/`.

| Route | Module | Engine |
| --- | --- | --- |
| `/image/compress` | Presets, format, quality, max size, target size | Image |
| `/image/convert` | JPEG / PNG / WebP / AVIF*, quality, background for transparency | Image |
| `/image/resize` | Fit within, crop to fill or percentage; size presets | Image |
| `/video/compress` | Presets, CRF, resolution, FPS, speed, audio | Video |
| `/video/convert` | MP4, WebM, MOV, MKV, GIF, MP3; fast stream copy | Video |
| `/settings/*` | General defaults, about & privacy (theme picker: header, local development only) | — |

\* AVIF appears only when the browser can encode it.

## Tab session

A reload must not lose the user's work, but files should not outlive the tab. `media/session/`:

- `JobSessionService` gives each tab a session id, kept in sessionStorage (survives reloads, not
  closing the tab). `ToolQueueFactory` attaches every queue to it.
- `ToolSession` (one per tool) restores the saved jobs into the queue, then mirrors each change to
  IndexedDB (`IdbJobStorage`, database `compressify-session`). Inputs are written once; job records
  are rewritten only when the status, result, options or error change, never for progress. A kept
  original is not stored twice. Inputs over 512 MB stay in memory only.
- Work that was processing is saved as queued; if the tool was running when the page was left, it
  starts again after the reload. While anything is processing, leaving the page asks for confirmation.
- At start-up, `restoreSavedTools()` (`tool-stores.ts`) creates the stores of every tool with saved
  jobs, so the activity indicator and restarts do not wait for the user to open that tool.
- Each open tab holds a Web Lock named after its session. Every 30 seconds (and at start-up), files of
  sessions whose lock is free are deleted: their tab was closed. A short grace period covers a tab that
  is reloading; without Web Locks, sessions that missed heartbeats for 3 minutes are deleted instead.
  A duplicated tab (which copies sessionStorage) finds the lock taken and starts its own session.

## Memory management

- Blobs are passed to workers by reference (no copy); `ImageBitmap`s are closed and canvases released
  after each encode.
- Object URLs are tracked per job and revoked on remove, clear, re-process and when a preview closes.
- Videos are read through WORKERFS; FFmpeg's in-memory output is deleted right after it is read.
- The FFmpeg worker is terminated after one minute without video work (configurable).
- Image size is capped at the browser's canvas limit and files with an error are reported per job
  instead of failing the whole queue.
