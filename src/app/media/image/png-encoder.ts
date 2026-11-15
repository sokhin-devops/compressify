import { crc32 } from '../utils/crc32';
import { QuantizedImage } from './png-quantizer';

const SIGNATURE = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const ascii = new TextEncoder();

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  out.set(ascii.encode(type), 4);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

/** Smallest PNG bit depth that can address `colors` palette entries. */
export function bitDepthFor(colors: number): 1 | 2 | 4 | 8 {
  if (colors <= 2) return 1;
  if (colors <= 4) return 2;
  if (colors <= 16) return 4;
  return 8;
}

/** Scanlines with a leading filter byte (0 = None, recommended for palette images). */
function scanlines(indices: Uint8Array, width: number, height: number, depth: number): Uint8Array {
  const stride = Math.ceil((width * depth) / 8);
  const out = new Uint8Array((stride + 1) * height);
  const perByte = 8 / depth;
  for (let y = 0; y < height; y++) {
    const row = y * (stride + 1);
    const src = y * width;
    if (depth === 8) {
      out.set(indices.subarray(src, src + width), row + 1);
      continue;
    }
    for (let x = 0; x < width; x++) {
      const shift = 8 - depth * ((x % perByte) + 1);
      out[row + 1 + Math.floor(x / perByte)]! |= indices[src + x]! << shift;
    }
  }
  return out;
}

async function zlibDeflate(data: Uint8Array): Promise<Uint8Array> {
  // 'deflate' is the zlib format (RFC 1950), exactly what PNG's IDAT expects.
  const stream = new Response(data as Uint8Array<ArrayBuffer>).body!.pipeThrough(
    new CompressionStream('deflate'),
  );
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Writes an indexed-colour PNG (colour type 3) with PLTE and, when needed, tRNS. */
export async function encodeIndexedPng(
  image: QuantizedImage,
  width: number,
  height: number,
): Promise<Blob> {
  const depth = bitDepthFor(image.colors);

  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  header[8] = depth;
  header[9] = 3; // indexed colour
  // compression, filter and interlace methods stay 0

  const plte = new Uint8Array(image.colors * 3);
  let lastTranslucent = -1;
  for (let i = 0; i < image.colors; i++) {
    plte[i * 3] = image.palette[i * 4]!;
    plte[i * 3 + 1] = image.palette[i * 4 + 1]!;
    plte[i * 3 + 2] = image.palette[i * 4 + 2]!;
    if (image.palette[i * 4 + 3]! < 255) lastTranslucent = i;
  }

  const parts: Uint8Array[] = [SIGNATURE, chunk('IHDR', header), chunk('PLTE', plte)];
  if (lastTranslucent >= 0) {
    const trns = new Uint8Array(lastTranslucent + 1);
    for (let i = 0; i <= lastTranslucent; i++) trns[i] = image.palette[i * 4 + 3]!;
    parts.push(chunk('tRNS', trns));
  }
  parts.push(chunk('IDAT', await zlibDeflate(scanlines(image.indices, width, height, depth))));
  parts.push(chunk('IEND', new Uint8Array(0)));

  return new Blob(parts as Uint8Array<ArrayBuffer>[], { type: 'image/png' });
}
