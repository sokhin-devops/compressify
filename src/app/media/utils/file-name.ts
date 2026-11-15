/** Splits "photo.final.JPG" into { base: 'photo.final', extension: 'JPG' }. */
export function splitFileName(name: string): { base: string; extension: string } {
  const dot = name.lastIndexOf('.');
  if (dot <= 0 || dot === name.length - 1) {
    return { base: name, extension: '' };
  }
  return { base: name.slice(0, dot), extension: name.slice(dot + 1) };
}

/**
 * Output name: the input's base name, an optional suffix and the new extension.
 * Characters that are invalid in file names on common systems are replaced.
 */
export function outputFileName(inputName: string, extension: string, suffix = ''): string {
  const { base } = splitFileName(inputName);
  const safe = `${base}${suffix}`.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim() || 'file';
  return extension ? `${safe}.${extension.toLowerCase()}` : safe;
}

/** Makes names unique for a ZIP: "a.jpg", "a (2).jpg", "a (3).jpg". */
export function uniqueNames(names: readonly string[]): string[] {
  const used = new Set<string>();
  return names.map((name) => {
    let candidate = name;
    let index = 2;
    while (used.has(candidate.toLowerCase())) {
      const { base, extension } = splitFileName(name);
      candidate = extension ? `${base} (${index}).${extension}` : `${base} (${index})`;
      index++;
    }
    used.add(candidate.toLowerCase());
    return candidate;
  });
}

/** The extension commonly used for an image MIME type, or the input's own. */
export function extensionForMime(mime: string, fallbackName: string): string {
  const known: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/avif': 'avif',
    'image/gif': 'gif',
    'video/mp4': 'mp4',
  };
  return known[mime] ?? splitFileName(fallbackName).extension;
}
