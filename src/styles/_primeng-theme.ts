import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';
import { DANGER_COLOR } from '../app/core/config/theme.config';
import { buildPalette, pickOnColor } from '../app/core/utils/color.utils';

// Written for @primeuix/themes 2 (PrimeNG 21, MIT): colours that differ between
// light and dark mode go under `colorScheme.light` / `colorScheme.dark`, sizes
// and weights at the top level. Themes 2 has no typography tokens: the base font
// size of buttons and form fields is set in _overrides.scss.

/** Neutral greys that match the surface/border/text tokens in _tokens.scss. */
const GRAY = {
  0: '#ffffff',
  50: '#f9fafb',
  100: '#f3f4f6',
  200: '#e5e7eb',
  300: '#d1d5db',
  400: '#9ca3af',
  500: '#6b7280',
  600: '#4b5563',
  700: '#374151',
  800: '#1f2937',
  900: '#111827',
  950: '#030712',
};

/**
 * Semantic primary tokens for one colour: shades 50..950, plus the text colour
 * on primary backgrounds (white or dark, whichever has more contrast). Light mode
 * uses shade 500 as the primary colour, dark mode 400 (Aura default).
 * Also used by ThemeService to re-colour PrimeNG at runtime.
 */
export function primaryTokens(primaryHex: string) {
  const palette = buildPalette(primaryHex);
  return {
    primary: palette,
    colorScheme: {
      light: { primary: { contrastColor: pickOnColor(palette[500]) } },
      dark: { primary: { contrastColor: pickOnColor(palette[400]) } },
    },
  };
}

/**
 * The app preset: Aura with the design tokens applied. Text-coloured primary
 * elements use --color-primary-strong (set by ThemeService) so they stay readable
 * on white for any chosen primary colour.
 */
export function createAppPreset(primaryHex: string) {
  const primary = primaryTokens(primaryHex);
  return definePreset(Aura, {
    primitive: {
      borderRadius: { md: '8px', lg: '10px' },
      red: buildPalette(DANGER_COLOR),
    },
    semantic: {
      primary: primary.primary,
      // Compact fields and buttons (34px tall at the 14px base size).
      formField: {
        paddingX: '0.625rem',
        paddingY: '0.375rem',
        sm: { fontSize: 'var(--font-size-xs)', paddingX: '0.5rem', paddingY: '0.25rem' },
        lg: { fontSize: 'var(--font-size-md)' },
      },
      colorScheme: {
        light: {
          surface: GRAY,
          primary: primary.colorScheme.light.primary,
          text: {
            color: '#1f2a37',
            // Same as --color-muted: 4.5:1 on the grey page background.
            mutedColor: '#646c79',
          },
          // A light backdrop like the localize app: the page stays visible
          // behind dialogs and drawers.
          mask: { background: 'rgba(0,0,0,0.12)' },
          highlight: { color: 'var(--color-primary-strong)' },
        },
        dark: {
          surface: GRAY,
          primary: primary.colorScheme.dark.primary,
          text: { color: '{surface.0}', mutedColor: '{surface.400}' },
          mask: { background: 'rgba(0,0,0,0.5)' },
          highlight: { color: 'rgba(255,255,255,.87)' },
        },
      },
    },
    components: {
      button: {
        colorScheme: {
          light: {
            outlined: {
              primary: { color: 'var(--color-primary-strong)' },
              danger: { color: '{red.600}', borderColor: '{red.300}' },
            },
            text: {
              primary: { color: 'var(--color-primary-strong)' },
              danger: { color: '{red.600}' },
            },
            link: {
              color: 'var(--color-primary-strong)',
              hoverColor: 'var(--color-primary-strong)',
            },
          },
          dark: {
            outlined: {
              primary: { color: '{primary.color}' },
              danger: { color: '{red.400}', borderColor: '{red.700}' },
            },
            text: {
              primary: { color: '{primary.color}' },
              danger: { color: '{red.400}' },
            },
            link: { color: '{primary.color}', hoverColor: '{primary.color}' },
          },
        },
      },
      badge: {
        colorScheme: {
          light: { danger: { background: '{red.600}' } },
          dark: { danger: { background: '{red.400}' } },
        },
      },
      // Typography aligned to the scale: titles semibold, labels medium (Aura's
      // button default), text regular.
      tag: {
        root: { fontSize: 'var(--font-size-xs)', fontWeight: 'var(--font-weight-semibold)' },
      },
      toast: {
        summary: { fontWeight: 'var(--font-weight-semibold)' },
        detail: { fontSize: 'var(--font-size-sm)', fontWeight: 'var(--font-weight-regular)' },
      },
      // Same layout as the localize app: a 50px light-grey header band with a
      // bottom border (_overrides.scss), then the content and the footer buttons.
      dialog: {
        header: { padding: '0 0.75rem 0 1.25rem' },
        title: { fontSize: 'var(--font-size-md)', fontWeight: 'var(--font-weight-semibold)' },
        content: { padding: '1.25rem' },
        footer: { padding: '0 1.25rem 1.25rem', gap: '0.5rem' },
      },
      confirmdialog: {
        icon: { size: '1.25rem', color: 'var(--color-danger)' },
        content: { gap: '0.75rem' },
      },
      drawer: {
        title: { fontSize: 'var(--font-size-md)', fontWeight: 'var(--font-weight-semibold)' },
      },
      select: {
        dropdown: { width: '2.25rem' },
      },
      toggleswitch: {
        root: { width: '2.25rem', height: '1.375rem' },
        handle: { size: '0.875rem' },
      },
      // Unselected select-button labels sit on surface.100; surface.600 keeps 4.5:1.
      togglebutton: {
        colorScheme: {
          light: { root: { color: '{surface.600}' } },
          dark: { root: { color: '{surface.400}' } },
        },
      },
    },
  });
}
