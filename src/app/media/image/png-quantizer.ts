/**
 * Colour quantization for PNG compression: reduces an RGBA image to an indexed
 * palette of at most 256 colours, like pngquant/TinyPNG, so it can be stored
 * as an 8-bit (or smaller) indexed PNG.
 *
 * Algorithm: median cut over a 5-bit-per-channel RGBA histogram, one k-means
 * refinement pass over the real pixels, then mapping with Floyd–Steinberg
 * dithering. Nearest-colour lookups are cached per histogram bucket, so the
 * cost grows with the number of distinct colours, not with palette × pixels.
 */

export interface QuantizedImage {
  /** RGBA, 4 bytes per entry. Fully transparent entries come first. */
  palette: Uint8Array;
  /** One palette index per pixel. */
  indices: Uint8Array;
  colors: number;
  /** True when the image already had few enough colours (no quality loss). */
  exact: boolean;
}

export interface QuantizeOptions {
  maxColors: number;
  dither?: boolean;
  /** 0..1, scales the diffused error. */
  ditherStrength?: number;
}

const BITS = 5;
const SHIFT = 8 - BITS;
const BUCKETS = 1 << (BITS * 4);
const TRANSPARENT_ALPHA = 8;

// Perceptual weights: green matters most, then red, alpha, blue.
const WR = 2;
const WG = 4;
const WB = 1;
const WA = 3;

function bucketOf(r: number, g: number, b: number, a: number): number {
  return ((r >> SHIFT) << 15) | ((g >> SHIFT) << 10) | ((b >> SHIFT) << 5) | (a >> SHIFT);
}

/** Centre of a bucket on one channel (0..255). */
function centre(bucket: number, channel: number): number {
  const shift = (3 - channel) * BITS;
  return (((bucket >> shift) & 31) << SHIFT) | (1 << (SHIFT - 1));
}

/** Returns the exact palette when the image has at most `max` colours, otherwise null. */
function exactPalette(data: Uint8ClampedArray, max: number): QuantizedImage | null {
  const lookup = new Map<number, number>();
  const pixels = data.length / 4;
  const indices = new Uint8Array(pixels);
  const colors: number[] = [];
  for (let p = 0, i = 0; p < pixels; p++, i += 4) {
    const a = data[i + 3]!;
    const key =
      a === 0 ? 0 : ((data[i]! << 24) | (data[i + 1]! << 16) | (data[i + 2]! << 8) | a) >>> 0;
    let index = lookup.get(key);
    if (index === undefined) {
      if (colors.length >= max) {
        return null;
      }
      index = colors.length;
      lookup.set(key, index);
      colors.push(key);
    }
    indices[p] = index;
  }
  return orderPalette(
    colors.map((key) => [key >>> 24, (key >>> 16) & 255, (key >>> 8) & 255, key & 255]),
    indices,
    true,
  );
}

/** Moves transparent entries to the front (keeps the PNG tRNS chunk short) and remaps indices. */
function orderPalette(entries: number[][], indices: Uint8Array, exact: boolean): QuantizedImage {
  const order = entries
    .map((entry, index) => ({ entry, index }))
    .sort((x, y) => (x.entry[3]! === 255 ? 1 : 0) - (y.entry[3]! === 255 ? 1 : 0));
  const remap = new Uint8Array(entries.length);
  const palette = new Uint8Array(entries.length * 4);
  order.forEach(({ entry, index }, position) => {
    remap[index] = position;
    palette.set(entry, position * 4);
  });
  for (let i = 0; i < indices.length; i++) {
    indices[i] = remap[indices[i]!]!;
  }
  return { palette, indices, colors: entries.length, exact };
}

interface Box {
  start: number;
  end: number;
  count: number;
  /** Channel with the widest weighted range and that range. */
  channel: number;
  range: number;
}

function describeBox(buckets: Uint32Array, counts: Uint32Array, start: number, end: number): Box {
  const min = [255, 255, 255, 255];
  const max = [0, 0, 0, 0];
  let count = 0;
  for (let i = start; i < end; i++) {
    const bucket = buckets[i]!;
    count += counts[bucket]!;
    for (let c = 0; c < 4; c++) {
      const value = centre(bucket, c);
      if (value < min[c]!) min[c] = value;
      if (value > max[c]!) max[c] = value;
    }
  }
  const weights = [WR, WG, WB, WA];
  let channel = 0;
  let range = -1;
  for (let c = 0; c < 4; c++) {
    const weighted = (max[c]! - min[c]!) * weights[c]!;
    if (weighted > range) {
      range = weighted;
      channel = c;
    }
  }
  return { start, end, count, channel, range };
}

function medianCut(buckets: Uint32Array, counts: Uint32Array, maxColors: number): number[][] {
  const boxes: Box[] = [describeBox(buckets, counts, 0, buckets.length)];
  while (boxes.length < maxColors) {
    // Split the box that is both populous and wide.
    let pick = -1;
    let best = 0;
    boxes.forEach((box, index) => {
      if (box.end - box.start < 2) return;
      const score = box.range * Math.sqrt(box.count);
      if (score > best) {
        best = score;
        pick = index;
      }
    });
    if (pick < 0) break;

    const box = boxes[pick]!;
    const shift = (3 - box.channel) * BITS;
    const slice = buckets.subarray(box.start, box.end);
    slice.sort((x, y) => ((x >> shift) & 31) - ((y >> shift) & 31));

    let half = box.count / 2;
    let split = box.start;
    for (let i = box.start; i < box.end - 1; i++) {
      half -= counts[buckets[i]!]!;
      split = i + 1;
      if (half <= 0) break;
    }
    boxes.splice(
      pick,
      1,
      describeBox(buckets, counts, box.start, split),
      describeBox(buckets, counts, split, box.end),
    );
  }

  return boxes.map((box) => {
    const sum = [0, 0, 0, 0];
    let weight = 0;
    for (let i = box.start; i < box.end; i++) {
      const bucket = buckets[i]!;
      const n = counts[bucket]!;
      weight += n;
      for (let c = 0; c < 4; c++) sum[c]! += centre(bucket, c) * n;
    }
    return sum.map((s) => Math.round(s / Math.max(1, weight)));
  });
}

class NearestColor {
  private readonly cache = new Int16Array(BUCKETS).fill(-1);

  constructor(
    private readonly palette: number[][],
    private readonly firstOpaque: number,
  ) {}

  find(r: number, g: number, b: number, a: number): number {
    const bucket = bucketOf(r, g, b, a);
    const cached = this.cache[bucket]!;
    if (cached >= 0) return cached;
    let best = this.firstOpaque;
    let bestDistance = Infinity;
    for (let i = this.firstOpaque; i < this.palette.length; i++) {
      const p = this.palette[i]!;
      const dr = p[0]! - r;
      const dg = p[1]! - g;
      const db = p[2]! - b;
      const da = p[3]! - a;
      const distance = WR * dr * dr + WG * dg * dg + WB * db * db + WA * da * da;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = i;
      }
    }
    this.cache[bucket] = best;
    return best;
  }
}

function clamp(value: number): number {
  return value < 0 ? 0 : value > 255 ? 255 : value;
}

export function quantize(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  options: QuantizeOptions,
): QuantizedImage {
  const maxColors = Math.max(2, Math.min(256, Math.round(options.maxColors)));
  const exact = exactPalette(data, maxColors);
  if (exact) return exact;

  const pixels = width * height;
  const counts = new Uint32Array(BUCKETS);
  let hasTransparent = false;
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3]!;
    if (a < TRANSPARENT_ALPHA) {
      hasTransparent = true;
      continue;
    }
    counts[bucketOf(data[i]!, data[i + 1]!, data[i + 2]!, a)]!++;
  }
  let distinct = 0;
  for (let i = 0; i < BUCKETS; i++) if (counts[i]) distinct++;
  const buckets = new Uint32Array(distinct);
  for (let i = 0, j = 0; i < BUCKETS; i++) if (counts[i]) buckets[j++] = i;

  const reserved = hasTransparent ? 1 : 0;
  let palette = medianCut(buckets, counts, maxColors - reserved);

  // One refinement pass: move each entry to the true mean of the pixels it represents.
  {
    const nearest = new NearestColor(palette, 0);
    const sums = palette.map(() => [0, 0, 0, 0, 0]);
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3]!;
      if (a < TRANSPARENT_ALPHA) continue;
      const s = sums[nearest.find(data[i]!, data[i + 1]!, data[i + 2]!, a)]!;
      s[0]! += data[i]!;
      s[1]! += data[i + 1]!;
      s[2]! += data[i + 2]!;
      s[3]! += a;
      s[4]!++;
    }
    palette = palette.map((entry, index) => {
      const s = sums[index]!;
      return s[4]! > 0 ? s.slice(0, 4).map((v) => Math.round(v / s[4]!)) : entry;
    });
  }

  if (hasTransparent) palette.unshift([0, 0, 0, 0]);
  const nearest = new NearestColor(palette, reserved);
  const indices = new Uint8Array(pixels);
  const strength = options.dither === false ? 0 : (options.ditherStrength ?? 0.8);

  if (strength === 0) {
    for (let p = 0, i = 0; p < pixels; p++, i += 4) {
      const a = data[i + 3]!;
      indices[p] =
        a < TRANSPARENT_ALPHA ? 0 : nearest.find(data[i]!, data[i + 1]!, data[i + 2]!, a);
    }
  } else {
    // Floyd–Steinberg with two rolling error rows (RGBA floats).
    let current = new Float32Array((width + 2) * 4);
    let next = new Float32Array((width + 2) * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const p = y * width + x;
        const i = p * 4;
        const e = (x + 1) * 4;
        const a0 = data[i + 3]!;
        if (a0 < TRANSPARENT_ALPHA) {
          indices[p] = 0;
          continue;
        }
        const r = clamp(data[i]! + current[e]!);
        const g = clamp(data[i + 1]! + current[e + 1]!);
        const b = clamp(data[i + 2]! + current[e + 2]!);
        const a = clamp(a0 + current[e + 3]!);
        const index = nearest.find(r, g, b, a);
        indices[p] = index;
        const chosen = palette[index]!;
        const errors = [r - chosen[0]!, g - chosen[1]!, b - chosen[2]!, a - chosen[3]!];
        for (let c = 0; c < 4; c++) {
          const err = errors[c]! * strength;
          current[e + 4 + c]! += (err * 7) / 16;
          next[e - 4 + c]! += (err * 3) / 16;
          next[e + c]! += (err * 5) / 16;
          next[e + 4 + c]! += err / 16;
        }
      }
      [current, next] = [next, current];
      next.fill(0);
    }
  }

  return orderPalette(palette, indices, false);
}

/** Palette size for a quality setting (0..1). */
export function paletteSizeForQuality(quality: number): number {
  if (quality >= 0.9) return 256;
  if (quality >= 0.75) return 192;
  if (quality >= 0.6) return 128;
  if (quality >= 0.4) return 64;
  return 32;
}
