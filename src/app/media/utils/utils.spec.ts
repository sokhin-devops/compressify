import { crc32 } from './crc32';
import { extensionForMime, outputFileName, splitFileName, uniqueNames } from './file-name';
import { formatBytes, formatDuration, savedRatio } from './format';
import { __zipInternals, createZip, ZipTooLargeError } from './zip';

const encode = (text: string) => new TextEncoder().encode(text);

describe('crc32', () => {
  it('matches the standard check value', () => {
    expect(crc32(encode('123456789'))).toBe(0xcbf43926);
  });

  it('can be computed in chunks', () => {
    const whole = crc32(encode('hello world'));
    const chunked = crc32(encode(' world'), crc32(encode('hello')));
    expect(chunked).toBe(whole);
  });

  it('is 0 for empty input', () => {
    expect(crc32(new Uint8Array(0))).toBe(0);
  });
});

describe('file names', () => {
  it('splits base name and extension', () => {
    expect(splitFileName('photo.final.JPG')).toEqual({ base: 'photo.final', extension: 'JPG' });
    expect(splitFileName('.hidden')).toEqual({ base: '.hidden', extension: '' });
    expect(splitFileName('noext')).toEqual({ base: 'noext', extension: '' });
  });

  it('builds output names with suffix and lowercase extension', () => {
    expect(outputFileName('Holiday.JPG', 'WEBP', '-compressed')).toBe('Holiday-compressed.webp');
    expect(outputFileName('clip.mov', 'mp4')).toBe('clip.mp4');
  });

  it('replaces characters that are invalid in file names', () => {
    expect(outputFileName('a:b*c?.png', 'png', '/x')).toBe('a_b_c__x.png');
  });

  it('makes ZIP entry names unique, ignoring case', () => {
    expect(uniqueNames(['a.jpg', 'A.jpg', 'a.jpg', 'b'])).toEqual([
      'a.jpg',
      'A (2).jpg',
      'a (3).jpg',
      'b',
    ]);
  });

  it('maps MIME types to extensions', () => {
    expect(extensionForMime('image/jpeg', 'x.jpeg')).toBe('jpg');
    expect(extensionForMime('application/unknown', 'x.bin')).toBe('bin');
  });
});

describe('formatting', () => {
  it('formats bytes with decimal units', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(934)).toBe('934 B');
    expect(formatBytes(1234)).toBe('1.23 kB');
    expect(formatBytes(12_345_678)).toBe('12.3 MB');
    expect(formatBytes(-1)).toBe('–');
  });

  it('computes the saved share', () => {
    expect(savedRatio(100, 25)).toBe(0.75);
    expect(savedRatio(100, 150)).toBe(-0.5);
    expect(savedRatio(0, 10)).toBe(0);
  });

  it('formats durations', () => {
    expect(formatDuration(65)).toBe('1:05');
    expect(formatDuration(3723)).toBe('1:02:03');
    expect(formatDuration(undefined)).toBe('–');
  });
});

describe('zip', () => {
  it('encodes DOS dates and times', () => {
    const { time, date } = __zipInternals.dosDateTime(new Date(2024, 4, 17, 13, 45, 30));
    expect(time).toBe((13 << 11) | (45 << 5) | 15);
    expect(date).toBe(((2024 - 1980) << 9) | (5 << 5) | 17);
  });

  it('writes local headers, a central directory and the end record', async () => {
    const files = [
      { name: 'a.txt', data: new Blob([encode('hello')]) },
      { name: 'ünïcode.txt', data: new Blob([encode('world!')]) },
    ];
    const zip = await createZip(files);
    const bytes = new Uint8Array(await zip.arrayBuffer());
    const view = new DataView(bytes.buffer);

    expect(view.getUint32(0, true)).toBe(0x04034b50);
    expect(view.getUint32(14, true)).toBe(crc32(encode('hello')));
    expect(view.getUint32(18, true)).toBe(5);

    const end = bytes.length - 22;
    expect(view.getUint32(end, true)).toBe(0x06054b50);
    expect(view.getUint16(end + 10, true)).toBe(2);
    const centralOffset = view.getUint32(end + 16, true);
    expect(view.getUint32(centralOffset, true)).toBe(0x02014b50);
    // UTF-8 flag on every entry.
    expect(view.getUint16(centralOffset + 8, true) & 0x0800).toBe(0x0800);
    // The second entry's local header sits where the central directory says.
    const secondHeader = 30 + encode('a.txt').length + 5;
    const nameLength = view.getUint16(centralOffset + 28, true);
    expect(view.getUint32(centralOffset + 46 + nameLength + 42, true)).toBe(secondHeader);
  });

  it('refuses archives beyond the ZIP limits', async () => {
    const huge = { name: 'x', data: { size: 0xffffffff } as Blob };
    await expect(createZip([huge])).rejects.toBeInstanceOf(ZipTooLargeError);
  });
});
