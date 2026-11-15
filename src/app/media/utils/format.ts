const UNITS = ['byte', 'kilobyte', 'megabyte', 'gigabyte'] as const;

/** "0 B", "934 B", "12.4 kB", "3.21 MB". Decimal units, like file managers on macOS and the web. */
export function formatBytes(bytes: number, locale = 'en'): string {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return '–';
  }
  if (bytes < 1000) {
    // Intl spells the byte unit out ("0 byte"); "B" matches kB/MB/GB.
    return `${new Intl.NumberFormat(locale).format(Math.round(bytes))} B`;
  }
  let value = bytes;
  let unit = 0;
  while (value >= 1000 && unit < UNITS.length - 1) {
    value /= 1000;
    unit++;
  }
  const digits = unit === 0 ? 0 : value < 10 ? 2 : value < 100 ? 1 : 0;
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: UNITS[unit],
    unitDisplay: 'short',
    maximumFractionDigits: digits,
  }).format(value);
}

/** Share saved, 0..1. Negative when the output is larger. */
export function savedRatio(original: number, output: number): number {
  return original > 0 ? (original - output) / original : 0;
}

/** "1:05", "12:30", "1:02:03". */
export function formatDuration(seconds: number | undefined): string {
  if (seconds === undefined || !Number.isFinite(seconds) || seconds < 0) {
    return '–';
  }
  const total = Math.round(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}
