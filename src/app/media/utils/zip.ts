import { crc32, crc32OfBlob } from './crc32';

export interface ZipEntry {
  name: string;
  data: Blob;
  lastModified?: Date;
}

/** ZIP without ZIP64 cannot address more than 4 GiB or 65,535 entries. */
export const ZIP_MAX_BYTES = 0xffffffff;
export const ZIP_MAX_ENTRIES = 0xffff;

export class ZipTooLargeError extends Error {
  constructor() {
    super('ZIP archives are limited to 4 GB and 65,535 files.');
    this.name = 'ZipTooLargeError';
  }
}

const encoder = new TextEncoder();

function dosDateTime(date: Date): { time: number; date: number } {
  const year = Math.max(1980, date.getFullYear());
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2),
    date: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  };
}

/**
 * Builds a ZIP archive with the "stored" method (no compression): media files
 * are already compressed, so deflating them again would only cost time. The
 * archive is assembled as a Blob of references, so file data is never copied;
 * only the CRC pass reads each file once, in chunks.
 */
export async function createZip(
  entries: readonly ZipEntry[],
  options: { signal?: AbortSignal; onProgress?: (done: number, total: number) => void } = {},
): Promise<Blob> {
  const total = entries.reduce((sum, entry) => sum + entry.data.size, 0);
  if (entries.length > ZIP_MAX_ENTRIES || total + entries.length * 200 > ZIP_MAX_BYTES) {
    throw new ZipTooLargeError();
  }

  const parts: BlobPart[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  let processed = 0;

  for (const entry of entries) {
    const name = encoder.encode(entry.name);
    const crc = await crc32OfBlob(entry.data, options.signal);
    const size = entry.data.size;
    const stamp = dosDateTime(entry.lastModified ?? new Date());

    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true); // version needed
    local.setUint16(6, 0x0800, true); // UTF-8 names
    local.setUint16(8, 0, true); // stored
    local.setUint16(10, stamp.time, true);
    local.setUint16(12, stamp.date, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, size, true);
    local.setUint32(22, size, true);
    local.setUint16(26, name.length, true);
    local.setUint16(28, 0, true);
    parts.push(local.buffer, name as Uint8Array<ArrayBuffer>, entry.data);

    const header = new DataView(new ArrayBuffer(46));
    header.setUint32(0, 0x02014b50, true);
    header.setUint16(4, 20, true); // version made by
    header.setUint16(6, 20, true); // version needed
    header.setUint16(8, 0x0800, true);
    header.setUint16(10, 0, true);
    header.setUint16(12, stamp.time, true);
    header.setUint16(14, stamp.date, true);
    header.setUint32(16, crc, true);
    header.setUint32(20, size, true);
    header.setUint32(24, size, true);
    header.setUint16(28, name.length, true);
    // 30: extra length, 32: comment length, 34: disk, 36: internal attrs, 38: external attrs
    header.setUint32(42, offset, true);
    const record = new Uint8Array(46 + name.length);
    record.set(new Uint8Array(header.buffer), 0);
    record.set(name, 46);
    central.push(record);

    offset += 30 + name.length + size;
    processed += size;
    options.onProgress?.(processed, total);
  }

  const centralSize = central.reduce((sum, record) => sum + record.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, entries.length, true);
  end.setUint16(10, entries.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);

  return new Blob([...parts, ...(central as Uint8Array<ArrayBuffer>[]), end.buffer], {
    type: 'application/zip',
  });
}

/** Exposed for tests. */
export const __zipInternals = { crc32, dosDateTime };
