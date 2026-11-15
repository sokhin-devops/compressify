export type LayoutMode = 'top' | 'side';

/**
 * Text colour on the header bar: always white, always dark, or whichever has
 * more contrast with the primary colour.
 */
export type HeaderTextMode = 'light' | 'dark' | 'auto';

export interface LanguageOption {
  /** Transloco language code. */
  code: string;
  /** Short text shown in the language pill. */
  short: string;
  /** Native language name shown in the menu. */
  name: string;
}

export interface ThemePreset {
  id: string;
  /** Translation key. */
  label: string;
  hex: string;
}
