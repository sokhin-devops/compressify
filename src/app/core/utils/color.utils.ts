export const PALETTE_SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;
export type PaletteShade = (typeof PALETTE_SHADES)[number];
export type Palette = Record<PaletteShade, string>;

export const LIGHT_TEXT = '#ffffff';
export const DARK_TEXT = '#1f2a37';

type Rgb = [number, number, number];

const HEX_PATTERN = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

/** Returns `#rrggbb` for `#RGB` / `#RRGGBB` input (the `#` is optional), or null when invalid. */
export function normalizeHex(input: string): string | null {
  const match = HEX_PATTERN.exec(input.trim());
  if (!match) {
    return null;
  }
  let hex = match[1].toLowerCase();
  if (hex.length === 3) {
    hex = [...hex].map((c) => c + c).join('');
  }
  return `#${hex}`;
}

function toRgb(hex: string): Rgb {
  const value = parseInt((normalizeHex(hex) ?? '#000000').slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function toHex([r, g, b]: Rgb): string {
  return `#${[r, g, b].map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;
}

/** Blends `color` towards `target`; `weight` is the share of `target` (0..1). */
export function mixColors(color: string, target: string, weight: number): string {
  const a = toRgb(color);
  const b = toRgb(target);
  return toHex([0, 1, 2].map((i) => a[i] * (1 - weight) + b[i] * weight) as Rgb);
}

/** 500 = chosen colour; lighter shades mix with white, darker shades mix with black. */
export function buildPalette(hex: string): Palette {
  const base = normalizeHex(hex) ?? '#000000';
  const white = '#ffffff';
  const black = '#000000';
  return {
    50: mixColors(base, white, 0.92),
    100: mixColors(base, white, 0.82),
    200: mixColors(base, white, 0.66),
    300: mixColors(base, white, 0.48),
    400: mixColors(base, white, 0.24),
    500: base,
    600: mixColors(base, black, 0.12),
    700: mixColors(base, black, 0.26),
    800: mixColors(base, black, 0.4),
    900: mixColors(base, black, 0.54),
    950: mixColors(base, black, 0.68),
  };
}

/** WCAG relative luminance. */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two colours (1..21). */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** White or dark text, whichever reads better on `background`. */
export function pickOnColor(background: string): string {
  return contrastRatio(LIGHT_TEXT, background) >= contrastRatio(DARK_TEXT, background)
    ? LIGHT_TEXT
    : DARK_TEXT;
}

/**
 * First shade (in the given order) that reaches `minRatio` against `background`.
 * Falls back to the last shade in the list.
 */
export function pickReadableShade(
  palette: Palette,
  background: string,
  shades: readonly PaletteShade[],
  minRatio = 4.5,
): string {
  const found = shades.find((shade) => contrastRatio(palette[shade], background) >= minRatio);
  return palette[found ?? shades[shades.length - 1]];
}
