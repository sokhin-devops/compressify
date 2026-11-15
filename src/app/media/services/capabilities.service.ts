import { Injectable, signal } from '@angular/core';
import { IMAGE_FORMATS, ImageFormat } from '../models/image-options.model';

function detectOffscreenCanvas(): boolean {
  try {
    return (
      typeof OffscreenCanvas !== 'undefined' &&
      'convertToBlob' in OffscreenCanvas.prototype &&
      new OffscreenCanvas(1, 1).getContext('2d') !== null
    );
  } catch {
    return false;
  }
}

async function canEncode(format: ImageFormat): Promise<boolean> {
  try {
    if (detectOffscreenCanvas()) {
      const canvas = new OffscreenCanvas(2, 2);
      canvas.getContext('2d');
      return (await canvas.convertToBlob({ type: format })).type === format;
    }
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 2;
    canvas.getContext('2d');
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, format));
    return blob?.type === format;
  } catch {
    return false;
  }
}

/**
 * What this browser can do: encodable image formats, workers, OffscreenCanvas,
 * WebAssembly and CPU threads. Format detection is async; `ready` resolves when
 * it is done (a few milliseconds).
 */
@Injectable({ providedIn: 'root' })
export class CapabilitiesService {
  readonly workers = typeof Worker !== 'undefined';
  readonly offscreenCanvas = detectOffscreenCanvas();
  readonly webAssembly = typeof WebAssembly === 'object';
  readonly compressionStream = typeof CompressionStream !== 'undefined';
  readonly threads = Math.max(1, globalThis.navigator?.hardwareConcurrency ?? 2);
  /** Suggested parallel image jobs: leave one core for the UI, at most 4. */
  readonly defaultParallelism = Math.min(4, Math.max(1, this.threads - 1));
  readonly deviceMemoryGb = (globalThis.navigator as { deviceMemory?: number } | undefined)
    ?.deviceMemory;

  /** JPEG and PNG are always encodable; WebP and AVIF depend on the browser. */
  readonly encodable = signal<ReadonlySet<ImageFormat>>(new Set(['image/jpeg', 'image/png']));
  /** True once format detection has finished. */
  readonly detected = signal(false);
  readonly ready: Promise<void>;

  constructor() {
    this.ready = Promise.all(IMAGE_FORMATS.map(async (f) => [f, await canEncode(f)] as const))
      .then((results) => {
        this.encodable.set(new Set(results.filter(([, ok]) => ok).map(([f]) => f)));
      })
      .catch(() => undefined)
      .finally(() => this.detected.set(true));
  }

  canEncode(format: ImageFormat): boolean {
    return this.encodable().has(format);
  }
}
