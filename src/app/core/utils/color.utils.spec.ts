import { DEFAULT_PRIMARY } from '../config/theme.config';
import {
  DARK_TEXT,
  LIGHT_TEXT,
  buildPalette,
  contrastRatio,
  normalizeHex,
  pickOnColor,
  pickReadableShade,
} from './color.utils';

describe('color utils', () => {
  it('normalizes #RGB and #RRGGBB and rejects anything else', () => {
    expect(normalizeHex('#ABC')).toBe('#aabbcc');
    expect(normalizeHex('69be28')).toBe('#69be28');
    expect(normalizeHex(' #69BE28 ')).toBe('#69be28');
    expect(normalizeHex('#69be2')).toBeNull();
    expect(normalizeHex('green')).toBeNull();
  });

  it('builds 11 shades with the chosen colour at 500', () => {
    const palette = buildPalette(DEFAULT_PRIMARY);
    expect(Object.keys(palette)).toHaveLength(11);
    expect(palette[500]).toBe(DEFAULT_PRIMARY);
    expect(palette[50]).not.toBe(palette[950]);
  });

  it('computes WCAG contrast', () => {
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 0);
    expect(contrastRatio('#777777', '#777777')).toBeCloseTo(1, 5);
  });

  it('picks the more readable text colour for a background', () => {
    expect(pickOnColor('#1d4ed8')).toBe(LIGHT_TEXT);
    // White on a light green is only ~2.3:1, so dark text wins…
    expect(pickOnColor('#69be28')).toBe(DARK_TEXT);
    // …while Compressify's default #2a8f06 keeps white text (~4.2:1).
    expect(pickOnColor(DEFAULT_PRIMARY)).toBe(LIGHT_TEXT);
  });

  it('finds a shade readable on white', () => {
    const palette = buildPalette(DEFAULT_PRIMARY);
    const shade = pickReadableShade(palette, '#ffffff', [600, 700, 800, 900, 950]);
    expect(contrastRatio(shade, '#ffffff')).toBeGreaterThanOrEqual(4.5);
  });
});
