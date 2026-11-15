/** CRC-32 (IEEE 802.3), as used by ZIP and PNG. */
const TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

/** Continues a running CRC. Start with `0`, then pass the previous return value. */
export function crc32(data: Uint8Array, previous = 0): number {
  let crc = ~previous >>> 0;
  for (let i = 0; i < data.length; i++) {
    crc = TABLE[(crc ^ data[i]!) & 0xff]! ^ (crc >>> 8);
  }
  return ~crc >>> 0;
}

const CHUNK_BYTES = 8 * 1024 * 1024;

/** CRC of a Blob, read in 8 MB slices so large videos never sit in memory twice. */
export async function crc32OfBlob(blob: Blob, signal?: AbortSignal): Promise<number> {
  let crc = 0;
  for (let offset = 0; offset < blob.size; offset += CHUNK_BYTES) {
    signal?.throwIfAborted();
    const chunk = await blob.slice(offset, offset + CHUNK_BYTES).arrayBuffer();
    crc = crc32(new Uint8Array(chunk), crc);
  }
  return crc;
}
