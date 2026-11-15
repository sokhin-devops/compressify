import { DOCUMENT, Injectable, computed, inject, signal } from '@angular/core';
import type { FFFSType, FFmpeg } from '@ffmpeg/ffmpeg';
import { JobContext, JobError, abortError } from '../models/media-job.model';
import { PreferencesService } from '../services/preferences.service';
import { parseDurationLine, parseProgressTime } from './ffmpeg-args';

export type VideoEngineState = 'idle' | 'loading' | 'ready' | 'error';

export interface VideoRunRequest {
  file: File;
  /** Output extension without the dot, e.g. 'mp4'. */
  extension: string;
  mime: string;
  /** Builds the command for the given virtual input and output paths. */
  args(input: string, output: string): string[];
  /** Duration in seconds when known (read lazily; probing may finish later). */
  duration?: () => number | undefined;
}

/** Size of ffmpeg-core.wasm, used when the server does not send Content-Length. */
const EXPECTED_WASM_BYTES = 32_232_419;
/** Unload FFmpeg after this long without video work (when enabled in Preferences). */
const IDLE_UNLOAD_MS = 60_000;
/** Lines of FFmpeg output kept for error details. */
const LOG_LINES = 12;

/** Rejects when `signal` aborts, without cancelling the shared work behind `promise`. */
function abortable<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(abortError());
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(abortError());
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (error: unknown) => {
        signal.removeEventListener('abort', onAbort);
        reject(error);
      },
    );
  });
}

/**
 * Video processing with FFmpeg.wasm. The library and its 31 MB core are only
 * downloaded when the first video job starts, from this app's own server
 * (vendor/ffmpeg, copied from node_modules at build time), so no file or
 * request goes to a third party. One job runs at a time.
 */
@Injectable({ providedIn: 'root' })
export class VideoEngineService {
  private readonly document = inject(DOCUMENT);
  private readonly preferences = inject(PreferencesService);

  readonly state = signal<VideoEngineState>('idle');
  readonly loadedBytes = signal(0);
  readonly totalBytes = signal(EXPECTED_WASM_BYTES);
  readonly loadProgress = computed(() =>
    Math.min(1, this.loadedBytes() / Math.max(1, this.totalBytes())),
  );
  /** Translation key or message of the last load failure. */
  readonly loadError = signal<string | null>(null);

  private ffmpeg: FFmpeg | null = null;
  private loading: Promise<FFmpeg> | null = null;
  /** FFFSType.WORKERFS, taken from the lazily imported module. */
  private workerFs: FFFSType | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private activeRuns = 0;
  private jobCounter = 0;
  private idleTimer: ReturnType<typeof setTimeout> | null = null;

  /** Loads FFmpeg if needed. Safe to call repeatedly (e.g. a "download now" button). */
  ensureLoaded(): Promise<FFmpeg> {
    if (this.ffmpeg) return Promise.resolve(this.ffmpeg);
    if (!this.loading) {
      this.loading = this.load().then(
        (ffmpeg) => {
          this.ffmpeg = ffmpeg;
          this.loading = null;
          this.scheduleIdleUnload();
          return ffmpeg;
        },
        (error: unknown) => {
          this.loading = null;
          this.state.set('error');
          this.loadError.set(String(error));
          throw new JobError('job.error.engineLoad', undefined, String(error));
        },
      );
    }
    return this.loading;
  }

  async run(request: VideoRunRequest, context: JobContext): Promise<Blob> {
    this.clearIdleTimer();
    this.activeRuns++;
    try {
      if (!this.ffmpeg) context.progress(0, 'job.stage.loadingEngine');
      await abortable(this.ensureLoaded(), context.signal);
      context.progress(0, 'job.stage.waiting');
      // One FFmpeg instance processes one file at a time.
      const run = this.queue.then(() => this.execute(request, context));
      this.queue = run.catch(() => undefined);
      // A job cancelled while waiting stops at once; its turn is then skipped.
      return await abortable(run, context.signal);
    } finally {
      this.activeRuns--;
      this.scheduleIdleUnload();
    }
  }

  /** Stops FFmpeg immediately (kills its worker) and frees its memory. */
  terminate(): void {
    this.ffmpeg?.terminate();
    this.ffmpeg = null;
    this.loading = null;
    this.state.set('idle');
  }

  private async load(): Promise<FFmpeg> {
    this.state.set('loading');
    this.loadError.set(null);
    this.loadedBytes.set(0);
    const base = new URL('vendor/ffmpeg/', this.document.baseURI);
    const { FFmpeg, FFFSType } = await import('@ffmpeg/ffmpeg');
    this.workerFs = FFFSType.WORKERFS;
    const wasmURL = await this.download(new URL('core/ffmpeg-core.wasm', base).href);
    const ffmpeg = new FFmpeg();
    try {
      await ffmpeg.load({
        classWorkerURL: new URL('worker/worker.js', base).href,
        coreURL: new URL('core/ffmpeg-core.js', base).href,
        wasmURL,
      });
    } catch (error) {
      ffmpeg.terminate();
      throw error;
    } finally {
      URL.revokeObjectURL(wasmURL);
    }
    this.state.set('ready');
    return ffmpeg;
  }

  /** Fetches the wasm with progress and returns an object URL for it. */
  private async download(url: string): Promise<string> {
    const response = await fetch(url);
    if (!response.ok || !response.body) {
      throw new Error(`HTTP ${response.status} for ${url}`);
    }
    const declared = Number(response.headers.get('content-length'));
    // A compressed transfer reports the compressed length; the stream yields more.
    this.totalBytes.set(
      declared > 0 ? Math.max(declared, EXPECTED_WASM_BYTES) : EXPECTED_WASM_BYTES,
    );
    const reader = response.body.getReader();
    const chunks: Uint8Array<ArrayBuffer>[] = [];
    let loaded = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      loaded += value.length;
      this.loadedBytes.set(Math.min(loaded, this.totalBytes()));
    }
    this.loadedBytes.set(this.totalBytes());
    return URL.createObjectURL(new Blob(chunks, { type: 'application/wasm' }));
  }

  private async execute(request: VideoRunRequest, context: JobContext): Promise<Blob> {
    context.signal.throwIfAborted();
    const ffmpeg = await this.ensureLoaded();
    const n = ++this.jobCounter;
    const dir = `/job${n}`;
    const output = `/output${n}.${request.extension}`;
    let input = '';
    let mounted = false;
    const logs: string[] = [];
    let duration = request.duration?.();

    const onLog = ({ message }: { message: string }) => {
      logs.push(message);
      if (logs.length > LOG_LINES) logs.shift();
      duration ??= request.duration?.() ?? parseDurationLine(message) ?? undefined;
      const time = parseProgressTime(message);
      if (time !== null && duration) {
        context.progress(Math.min(0.99, time / duration), 'job.stage.encoding');
      }
    };
    const onProgress = ({ progress }: { progress: number }) => {
      // FFmpeg's own estimate, only used when the duration is unknown.
      if (!duration && progress > 0 && progress <= 1) {
        context.progress(Math.min(0.99, progress), 'job.stage.encoding');
      }
    };
    const onAbort = () => this.terminate();

    try {
      await ffmpeg.createDir(dir);
      try {
        // WORKERFS reads the File in place: no copy of the video in wasm memory.
        mounted =
          this.workerFs !== null &&
          (await ffmpeg.mount(this.workerFs, { files: [request.file] }, dir));
      } catch {
        mounted = false;
      }
      if (mounted) {
        input = `${dir}/${request.file.name}`;
      } else {
        input = `${dir}/input`;
        await ffmpeg.writeFile(input, new Uint8Array(await request.file.arrayBuffer()));
      }
      context.signal.throwIfAborted();
      context.progress(0, 'job.stage.encoding');

      ffmpeg.on('log', onLog);
      ffmpeg.on('progress', onProgress);
      context.signal.addEventListener('abort', onAbort, { once: true });

      let code: number;
      try {
        code = await ffmpeg.exec(request.args(input, output));
      } catch (error) {
        if (context.signal.aborted) throw abortError();
        // A crash (e.g. out of memory) leaves the instance unusable.
        this.terminate();
        throw new JobError('job.error.ffmpeg', undefined, `${String(error)}\n${logs.join('\n')}`);
      }
      context.signal.throwIfAborted();
      if (code !== 0) {
        throw new JobError('job.error.ffmpeg', undefined, logs.join('\n'));
      }
      context.progress(1, 'job.stage.finishing');
      const data = await ffmpeg.readFile(output);
      if (!(data instanceof Uint8Array) || data.length === 0) {
        throw new JobError('job.error.ffmpeg', undefined, logs.join('\n'));
      }
      return new Blob([data as Uint8Array<ArrayBuffer>], { type: request.mime });
    } finally {
      ffmpeg.off('log', onLog);
      ffmpeg.off('progress', onProgress);
      context.signal.removeEventListener('abort', onAbort);
      if (this.ffmpeg === ffmpeg) {
        await this.cleanup(ffmpeg, { dir, input, output, mounted });
      }
    }
  }

  /** Removes the job's virtual files so memory does not grow from job to job. */
  private async cleanup(
    ffmpeg: FFmpeg,
    paths: { dir: string; input: string; output: string; mounted: boolean },
  ): Promise<void> {
    const attempt = async (step: () => Promise<unknown>) => {
      try {
        await step();
      } catch {
        // The file may not exist (e.g. FFmpeg failed before writing it).
      }
    };
    await attempt(() => ffmpeg.deleteFile(paths.output));
    if (paths.mounted) {
      await attempt(() => ffmpeg.unmount(paths.dir));
    } else if (paths.input) {
      await attempt(() => ffmpeg.deleteFile(paths.input));
    }
    await attempt(() => ffmpeg.deleteDir(paths.dir));
  }

  private scheduleIdleUnload(): void {
    this.clearIdleTimer();
    if (!this.preferences.state().unloadIdleVideoEngine) return;
    this.idleTimer = setTimeout(() => {
      if (this.activeRuns === 0 && this.ffmpeg) {
        this.terminate();
      }
    }, IDLE_UNLOAD_MS);
  }

  private clearIdleTimer(): void {
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
  }
}
