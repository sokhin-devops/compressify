/**
 * Image processing shared by the Web Worker and the main-thread fallback.
 * Only uses types available in both the DOM and WebWorker libs.
 */
import {
  EncodedImage,
  ImageEncodeOptions,
  isLossy,
  supportsAlpha,
} from '../models/image-options.model';
import { encodeIndexedPng } from './png-encoder';
import { paletteSizeForQuality, quantize } from './png-quantizer';
import { SourceRect, exceedsCanvasLimits, planResize } from './resize';

/** The parts of a 2D context the encoder uses (OffscreenCanvas or HTMLCanvasElement). */
export interface Surface2D {
  fillStyle: string | CanvasGradient | CanvasPattern;
  imageSmoothingEnabled: boolean;
  imageSmoothingQuality: ImageSmoothingQuality;
  fillRect(x: number, y: number, w: number, h: number): void;
  drawImage(
    image: CanvasImageSource,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
  ): void;
  getImageData(sx: number, sy: number, sw: number, sh: number): ImageData;
}

export interface Surface {
  width: number;
  height: number;
  getContext(contextId: '2d'): unknown;
}

export interface EncoderHost {
  createSurface(width: number, height: number): Surface;
  toBlob(surface: Surface, type: string, quality?: number): Promise<Blob>;
}

/** Error with a translation key, sent across the worker boundary as plain data. */
export class EncodeError extends Error {
  constructor(
    message: string,
    readonly params?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'EncodeError';
  }
}

function context(surface: Surface): Surface2D {
  const ctx = surface.getContext('2d') as Surface2D | null;
  if (!ctx) {
    throw new EncodeError('job.error.tooLarge');
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  return ctx;
}

function release(surface: Surface): void {
  // Safari keeps canvas memory until the size is reset.
  surface.width = 0;
  surface.height = 0;
}

async function decode(file: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new EncodeError('job.error.decode');
  }
}

/**
 * Draws `crop` of `source` at `width × height`. Large reductions are done in
 * halving steps, which keeps fine detail sharp and avoids aliasing.
 */
function drawScaled(
  host: EncoderHost,
  source: ImageBitmap,
  crop: SourceRect,
  width: number,
  height: number,
  background: string | null,
): Surface {
  let current: CanvasImageSource = source;
  let rect = crop;
  let step: Surface | null = null;

  while (rect.sw >= width * 2 && rect.sh >= height * 2) {
    const w = Math.max(width, Math.round(rect.sw / 2));
    const h = Math.max(height, Math.round(rect.sh / 2));
    const next = host.createSurface(w, h);
    context(next).drawImage(current, rect.sx, rect.sy, rect.sw, rect.sh, 0, 0, w, h);
    if (step) release(step);
    step = next;
    current = next as unknown as CanvasImageSource;
    rect = { sx: 0, sy: 0, sw: w, sh: h };
  }

  const output = host.createSurface(width, height);
  const ctx = context(output);
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(current, rect.sx, rect.sy, rect.sw, rect.sh, 0, 0, width, height);
  if (step) release(step);
  return output;
}

async function encodeLossy(
  host: EncoderHost,
  surface: Surface,
  options: ImageEncodeOptions,
): Promise<Blob> {
  const encode = async (quality: number) => {
    const blob = await host.toBlob(surface, options.format, quality);
    if (blob.type !== options.format) {
      throw new EncodeError('job.error.formatUnsupported', { format: options.format });
    }
    return blob;
  };

  const first = await encode(options.quality);
  const target = options.targetBytes;
  if (!target || first.size <= target) {
    return first;
  }
  // Highest quality that fits the target, by binary search.
  let low = 0.05;
  let high = options.quality;
  let best: Blob | null = null;
  let smallest = first;
  for (let i = 0; i < 7; i++) {
    const quality = (low + high) / 2;
    const blob = await encode(quality);
    if (blob.size <= target) {
      best = blob;
      low = quality;
    } else {
      high = quality;
      if (blob.size < smallest.size) smallest = blob;
    }
  }
  return best ?? smallest;
}

async function encodePng(host: EncoderHost, surface: Surface, quality: number): Promise<Blob> {
  const { width, height } = surface;
  const pixels = context(surface).getImageData(0, 0, width, height).data;
  if (quality >= 1) {
    // Lossless: an exact palette when the image has ≤ 256 colours, else the browser's PNG.
    const exact = quantize(pixels, width, height, { maxColors: 256, dither: false });
    if (exact.exact) {
      return encodeIndexedPng(exact, width, height);
    }
    return host.toBlob(surface, 'image/png');
  }
  const quantized = quantize(pixels, width, height, {
    maxColors: paletteSizeForQuality(quality),
    dither: true,
  });
  return encodeIndexedPng(quantized, width, height);
}

export async function encodeImage(
  host: EncoderHost,
  file: Blob,
  options: ImageEncodeOptions,
): Promise<EncodedImage> {
  const bitmap = await decode(file);
  const sourceWidth = bitmap.width;
  const sourceHeight = bitmap.height;
  let surface: Surface | null = null;
  try {
    const plan = planResize(sourceWidth, sourceHeight, options.resize);
    if (exceedsCanvasLimits(plan.width, plan.height)) {
      throw new EncodeError('job.error.tooLarge');
    }
    const background = supportsAlpha(options.format) ? null : options.background || '#ffffff';
    surface = drawScaled(host, bitmap, plan.crop, plan.width, plan.height, background);
    const blob = isLossy(options.format)
      ? await encodeLossy(host, surface, options)
      : await encodePng(host, surface, options.quality);
    return { blob, width: plan.width, height: plan.height, sourceWidth, sourceHeight };
  } catch (error) {
    if (error instanceof EncodeError) throw error;
    // Out of memory or a canvas the browser refused to create.
    throw new EncodeError('job.error.encode', { detail: String(error) });
  } finally {
    bitmap.close();
    if (surface) release(surface);
  }
}

/** A small preview that fits in `size × size`, with transparency kept. */
export async function createThumbnail(
  host: EncoderHost,
  file: Blob,
  size: number,
): Promise<EncodedImage> {
  const bitmap = await decode(file);
  const sourceWidth = bitmap.width;
  const sourceHeight = bitmap.height;
  try {
    const plan = planResize(sourceWidth, sourceHeight, {
      mode: 'fit',
      width: size,
      height: size,
    });
    const surface = drawScaled(host, bitmap, plan.crop, plan.width, plan.height, null);
    try {
      let blob = await host.toBlob(surface, 'image/webp', 0.8);
      if (blob.type !== 'image/webp') {
        blob = await host.toBlob(surface, 'image/png');
      }
      return { blob, width: plan.width, height: plan.height, sourceWidth, sourceHeight };
    } finally {
      release(surface);
    }
  } finally {
    bitmap.close();
  }
}

/** Host backed by OffscreenCanvas (workers and modern main threads). */
export const offscreenHost: EncoderHost = {
  createSurface: (width, height) => new OffscreenCanvas(width, height),
  toBlob: (surface, type, quality) =>
    (surface as OffscreenCanvas).convertToBlob(
      quality === undefined ? { type } : { type, quality },
    ),
};
