import { Injectable, inject } from '@angular/core';
import { EncodedImage, ImageEncodeOptions } from '../models/image-options.model';
import { JobError, abortError } from '../models/media-job.model';
import { CapabilitiesService } from '../services/capabilities.service';
import { PreferencesService } from '../services/preferences.service';
import {
  EncodeError,
  EncoderHost,
  createThumbnail,
  encodeImage,
  offscreenHost,
} from './image-encoder';
import { ImageTask, ImageWorkerRequest, ImageWorkerResponse } from './image-worker.protocol';

interface Task {
  id: number;
  task: ImageTask;
  resolve(image: EncodedImage): void;
  reject(error: unknown): void;
  signal?: AbortSignal;
  cleanup(): void;
}

interface Slot {
  worker: Worker;
  task: Task | null;
  /** Set once the worker has answered a message, i.e. it loaded fine. */
  responded: boolean;
}

/** Terminate idle workers after this long, to give their memory back. */
const IDLE_MS = 30_000;

/** Main-thread host for browsers without OffscreenCanvas in workers. */
const domHost: EncoderHost = {
  createSurface: (width, height) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  },
  toBlob: (surface, type, quality) =>
    new Promise((resolve, reject) =>
      (surface as HTMLCanvasElement).toBlob(
        (blob) => (blob ? resolve(blob) : reject(new EncodeError('job.error.encode'))),
        type,
        quality,
      ),
    ),
};

function toJobError(error: string, params?: Record<string, unknown>): JobError {
  return new JobError(
    error,
    params,
    typeof params?.['detail'] === 'string' ? params['detail'] : undefined,
  );
}

/**
 * Runs image tasks on a pool of Web Workers (lazy, sized from Preferences).
 * Cancelling a running task terminates its worker so the CPU is freed at once.
 * Falls back to the main thread when workers cannot use OffscreenCanvas.
 */
@Injectable({ providedIn: 'root' })
export class ImageEngineService {
  private readonly capabilities = inject(CapabilitiesService);
  private readonly preferences = inject(PreferencesService);

  private readonly slots: Slot[] = [];
  private readonly pending: Task[] = [];
  private nextId = 1;
  private idleTimer: ReturnType<typeof setTimeout> | null = null;
  private workersFailed = false;
  private mainThreadChain: Promise<unknown> = Promise.resolve();

  get usesWorkers(): boolean {
    return this.capabilities.workers && this.capabilities.offscreenCanvas && !this.workersFailed;
  }

  encode(file: Blob, options: ImageEncodeOptions, signal?: AbortSignal): Promise<EncodedImage> {
    return this.run({ type: 'encode', file, options }, signal);
  }

  thumbnail(file: Blob, size = 160, signal?: AbortSignal): Promise<EncodedImage> {
    return this.run({ type: 'thumbnail', file, size }, signal);
  }

  private run(task: ImageTask, signal?: AbortSignal): Promise<EncodedImage> {
    if (signal?.aborted) {
      return Promise.reject(abortError());
    }
    if (!this.usesWorkers) {
      return this.runOnMainThread(task, signal);
    }
    return new Promise<EncodedImage>((resolve, reject) => {
      const entry: Task = {
        id: this.nextId++,
        task,
        resolve,
        reject,
        signal,
        cleanup: () => signal?.removeEventListener('abort', onAbort),
      };
      const onAbort = () => this.abort(entry);
      signal?.addEventListener('abort', onAbort, { once: true });
      this.pending.push(entry);
      this.dispatch();
    });
  }

  /** One image at a time on the main thread, so memory use stays bounded. */
  private runOnMainThread(task: ImageTask, signal?: AbortSignal): Promise<EncodedImage> {
    const run = this.mainThreadChain.then(() => {
      signal?.throwIfAborted();
      return this.executeOnMainThread(task, signal);
    });
    this.mainThreadChain = run.catch(() => undefined);
    return run;
  }

  private async executeOnMainThread(task: ImageTask, signal?: AbortSignal): Promise<EncodedImage> {
    const host = this.capabilities.offscreenCanvas ? offscreenHost : domHost;
    try {
      const image =
        task.type === 'encode'
          ? await encodeImage(host, task.file, task.options)
          : await createThumbnail(host, task.file, task.size);
      signal?.throwIfAborted();
      return image;
    } catch (error) {
      if (error instanceof EncodeError) throw toJobError(error.message, error.params);
      throw error;
    }
  }

  private dispatch(): void {
    this.clearIdleTimer();
    const size = this.preferences.imageConcurrency();

    // Shrink the pool when the setting was lowered (idle workers only).
    for (let i = this.slots.length - 1; i >= size; i--) {
      const slot = this.slots[i]!;
      if (!slot.task) {
        slot.worker.terminate();
        this.slots.splice(i, 1);
      }
    }

    while (this.pending.length > 0) {
      let slot = this.slots.find((s) => !s.task);
      if (!slot && this.slots.length < size) {
        slot = this.createSlot();
        if (!slot) return;
      }
      if (!slot) break;
      const entry = this.pending.shift()!;
      slot.task = entry;
      const request: ImageWorkerRequest = { ...entry.task, id: entry.id };
      slot.worker.postMessage(request);
    }

    if (this.pending.length === 0 && this.slots.every((s) => !s.task)) {
      this.idleTimer = setTimeout(() => this.terminateIdle(), IDLE_MS);
    }
  }

  private createSlot(): Slot | undefined {
    let worker: Worker;
    try {
      worker = new Worker(new URL('./image.worker', import.meta.url), { type: 'module' });
    } catch {
      this.fallBackToMainThread();
      return undefined;
    }
    const slot: Slot = { worker, task: null, responded: false };
    worker.onmessage = ({ data }: MessageEvent<ImageWorkerResponse>) => {
      slot.responded = true;
      this.onMessage(slot, data);
    };
    worker.onerror = (event) => {
      event.preventDefault();
      const task = slot.task;
      this.replaceWorker(slot);
      if (!slot.responded) {
        // The worker never started (blocked or unsupported module workers).
        if (task) this.pending.unshift(task);
        this.fallBackToMainThread();
        return;
      }
      if (task) {
        task.cleanup();
        task.reject(new JobError('job.error.encode', { detail: event.message }));
      }
      this.dispatch();
    };
    this.slots.push(slot);
    return slot;
  }

  private onMessage(slot: Slot, response: ImageWorkerResponse): void {
    const task = slot.task;
    if (!task || task.id !== response.id) {
      return;
    }
    slot.task = null;
    task.cleanup();
    if (response.ok) {
      task.resolve(response.image);
    } else {
      task.reject(toJobError(response.error, response.params));
    }
    this.dispatch();
  }

  private abort(task: Task): void {
    const index = this.pending.indexOf(task);
    if (index >= 0) {
      this.pending.splice(index, 1);
    } else {
      const slot = this.slots.find((s) => s.task === task);
      if (!slot) return;
      // The encoder cannot be interrupted; replace the worker instead.
      this.replaceWorker(slot);
    }
    task.cleanup();
    task.reject(abortError());
    this.dispatch();
  }

  private replaceWorker(slot: Slot): void {
    slot.worker.terminate();
    slot.task = null;
    const index = this.slots.indexOf(slot);
    if (index >= 0) this.slots.splice(index, 1);
  }

  /** Workers could not start (blocked or unsupported): run everything on the main thread. */
  private fallBackToMainThread(): void {
    this.workersFailed = true;
    const tasks = this.pending.splice(0);
    for (const task of tasks) {
      task.cleanup();
      this.runOnMainThread(task.task, task.signal).then(task.resolve, task.reject);
    }
  }

  private terminateIdle(): void {
    if (this.pending.length > 0 || this.slots.some((s) => s.task)) return;
    for (const slot of this.slots.splice(0)) slot.worker.terminate();
  }

  private clearIdleTimer(): void {
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
  }
}
