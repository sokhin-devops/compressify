import { ImageCompressSettings, compressEncodeOptions, resolveImageFormat } from './image-presets';
import { bitDepthFor, encodeIndexedPng } from './png-encoder';
import { paletteSizeForQuality, quantize } from './png-quantizer';
import { exceedsCanvasLimits, planResize } from './resize';
import { ImageFormat } from '../models/image-options.model';

const ALL: ReadonlySet<ImageFormat> = new Set(['image/jpeg', 'image/png', 'image/webp']);

describe('planResize', () => {
  it('keeps the size without resizing', () => {
    expect(planResize(4000, 3000, { mode: 'none' })).toMatchObject({ width: 4000, height: 3000 });
  });

  it('fits inside a box and keeps proportions', () => {
    expect(planResize(4000, 3000, { mode: 'fit', width: 1920, height: 1080 })).toMatchObject({
      width: 1440,
      height: 1080,
    });
    expect(planResize(4000, 3000, { mode: 'fit', width: 1000 })).toMatchObject({
      width: 1000,
      height: 750,
    });
  });

  it('never enlarges in fit mode unless allowed', () => {
    expect(planResize(800, 600, { mode: 'fit', width: 1600 })).toMatchObject({
      width: 800,
      height: 600,
    });
    expect(planResize(800, 600, { mode: 'fit', width: 1600, allowUpscale: true })).toMatchObject({
      width: 1600,
      height: 1200,
    });
  });

  it('crops around the centre to fill an exact size', () => {
    const plan = planResize(4000, 3000, { mode: 'cover', width: 1000, height: 1000 });
    expect(plan.width).toBe(1000);
    expect(plan.height).toBe(1000);
    expect(plan.crop).toEqual({ sx: 500, sy: 0, sw: 3000, sh: 3000 });
  });

  it('scales by percentage', () => {
    expect(planResize(1001, 500, { mode: 'percent', percent: 50 })).toMatchObject({
      width: 501,
      height: 250,
    });
  });

  it('detects canvas limits', () => {
    expect(exceedsCanvasLimits(16384, 16384)).toBe(false);
    expect(exceedsCanvasLimits(16385, 10)).toBe(true);
  });
});

describe('image presets', () => {
  it('keeps the original format when encodable', () => {
    expect(resolveImageFormat('image/webp', 'original', ALL)).toBe('image/webp');
    expect(resolveImageFormat('image/gif', 'original', ALL)).toBe('image/png');
    expect(resolveImageFormat('image/bmp', 'original', ALL)).toBe('image/jpeg');
  });

  it('falls back to JPEG when the chosen format is not encodable', () => {
    expect(resolveImageFormat('image/png', 'image/avif', ALL)).toBe('image/jpeg');
  });

  it('applies presets', () => {
    const settings: ImageCompressSettings = {
      preset: 'small',
      quality: 50,
      format: 'original',
      maxWidth: null,
      maxHeight: null,
      targetKb: null,
    };
    const options = compressEncodeOptions(settings, 'image/jpeg', ALL);
    expect(options.quality).toBe(0.65);
    expect(options.resize).toEqual({ mode: 'fit', width: 1920, height: 1920 });
  });

  it('applies custom settings', () => {
    const options = compressEncodeOptions(
      {
        preset: 'custom',
        quality: 72,
        format: 'image/webp',
        maxWidth: 800,
        maxHeight: null,
        targetKb: 150,
      },
      'image/jpeg',
      ALL,
    );
    expect(options).toMatchObject({
      format: 'image/webp',
      quality: 0.72,
      resize: { mode: 'fit', width: 800, height: null },
      targetBytes: 150_000,
    });
  });
});

/** RGBA pixels from a generator. */
function image(width: number, height: number, pixel: (x: number, y: number) => number[]) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) data.set(pixel(x, y), (y * width + x) * 4);
  }
  return data;
}

describe('png quantizer', () => {
  it('keeps an exact palette for images with few colours', () => {
    const data = image(8, 8, (x) => (x < 4 ? [255, 0, 0, 255] : [0, 0, 255, 255]));
    const result = quantize(data, 8, 8, { maxColors: 256 });
    expect(result.exact).toBe(true);
    expect(result.colors).toBe(2);
    expect(Array.from(result.palette)).toEqual(
      expect.arrayContaining([255, 0, 0, 255, 0, 0, 255, 255]),
    );
  });

  it('puts transparent entries first', () => {
    const data = image(4, 1, (x) => (x === 0 ? [10, 20, 30, 0] : [200, 100, 50, 255]));
    const result = quantize(data, 4, 1, { maxColors: 256 });
    expect(Array.from(result.palette.slice(0, 4))).toEqual([0, 0, 0, 0]);
    expect(result.indices[0]).toBe(0);
    expect(result.indices[1]).toBe(1);
  });

  it('reduces a gradient to the requested palette size', () => {
    const data = image(64, 64, (x, y) => [x * 4, y * 4, (x + y) * 2, 255]);
    const result = quantize(data, 64, 64, { maxColors: 32 });
    expect(result.exact).toBe(false);
    expect(result.colors).toBeLessThanOrEqual(32);
    expect(Math.max(...result.indices)).toBeLessThan(result.colors);
    // Every pixel maps to a colour close to the original (dithering aside).
    let error = 0;
    for (let i = 0; i < 64 * 64; i++) {
      const p = result.indices[i]! * 4;
      error += Math.abs(result.palette[p]! - data[i * 4]!);
    }
    expect(error / (64 * 64)).toBeLessThan(24);
  });

  it('maps quality to palette sizes', () => {
    expect(paletteSizeForQuality(0.9)).toBe(256);
    expect(paletteSizeForQuality(0.8)).toBe(192);
    expect(paletteSizeForQuality(0.65)).toBe(128);
    expect(paletteSizeForQuality(0.1)).toBe(32);
  });
});

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Response(data as Uint8Array<ArrayBuffer>).body!.pipeThrough(
    new DecompressionStream('deflate'),
  );
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

describe('indexed png encoder', () => {
  async function decode(blob: Blob) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const view = new DataView(bytes.buffer);
    const chunks: Record<string, Uint8Array> = {};
    let offset = 8;
    while (offset < bytes.length) {
      const length = view.getUint32(offset);
      const type = new TextDecoder().decode(bytes.subarray(offset + 4, offset + 8));
      chunks[type] = bytes.subarray(offset + 8, offset + 8 + length);
      offset += 12 + length;
    }
    return { signature: Array.from(bytes.subarray(0, 8)), chunks };
  }

  it('picks the smallest bit depth', () => {
    expect(bitDepthFor(2)).toBe(1);
    expect(bitDepthFor(3)).toBe(2);
    expect(bitDepthFor(16)).toBe(4);
    expect(bitDepthFor(17)).toBe(8);
  });

  it('writes a valid indexed PNG with packed scanlines', async () => {
    const data = image(5, 2, (x, y) => ((x + y) % 2 ? [0, 0, 0, 255] : [255, 255, 255, 128]));
    const quantized = quantize(data, 5, 2, { maxColors: 256 });
    const blob = await encodeIndexedPng(quantized, 5, 2);
    const { signature, chunks } = await decode(blob);

    expect(signature).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const ihdr = new DataView(chunks['IHDR']!.buffer, chunks['IHDR']!.byteOffset);
    expect(ihdr.getUint32(0)).toBe(5);
    expect(ihdr.getUint32(4)).toBe(2);
    expect(chunks['IHDR']![8]).toBe(1); // 2 colours → 1 bit per pixel
    expect(chunks['IHDR']![9]).toBe(3); // indexed colour
    expect(chunks['PLTE']!.length).toBe(6);
    expect(chunks['tRNS']).toBeDefined();

    // Each 5-pixel row is 1 filter byte + 1 packed byte.
    const raw = await inflate(chunks['IDAT']!);
    expect(raw.length).toBe(4);
    const rowIndices = (row: number) => {
      const byte = raw[row * 2 + 1]!;
      return Array.from({ length: 5 }, (_, x) => (byte >> (7 - x)) & 1);
    };
    expect(rowIndices(0)).toEqual(Array.from(quantized.indices.subarray(0, 5)));
    expect(rowIndices(1)).toEqual(Array.from(quantized.indices.subarray(5, 10)));
  });
});
