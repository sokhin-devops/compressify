import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';
import { DANGER_COLOR } from '../app/core/config/theme.config';
import { buildPalette, pickOnColor } from '../app/core/utils/color.utils';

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
 * PrimeNG `semantic.primary` for a single colour: shades 50..950 plus the text
 * colour used on primary backgrounds (white or dark, whichever has more contrast).
 * Light mode uses shade 500 as the primary colour, dark mode uses 400 (Aura default).
 */
export function primarySemantic(primaryHex: string) {
  const palette = buildPalette(primaryHex);
  return {
    ...palette,
    contrastColor: `light-dark(${pickOnColor(palette[500])}, ${pickOnColor(palette[400])})`,
  };
}

/**
 * The app preset: Aura with the design tokens applied. Text-coloured primary
 * elements use --color-primary-strong (set by ThemeService) so they stay readable
 * on white for any chosen primary colour.
 */
export function createAppPreset(primaryHex: string) {
  return definePreset(Aura, {
    primitive: {
      borderRadius: { md: '8px', lg: '10px' },
      red: buildPalette(DANGER_COLOR),
    },
    semantic: {
      primary: primarySemantic(primaryHex),
      surface: GRAY,
      // PrimeNG reads the same type scale as the rest of the app (_tokens.scss).
      typography: {
        fontFamily: 'inherit',
        fontSize: 'var(--font-size-base)',
        fontWeight: 'var(--font-weight-regular)',
        lineHeight: 'var(--line-height-base)',
      },
      formField: {
        sm: { fontSize: 'var(--font-size-xs)' },
        lg: { fontSize: 'var(--font-size-md)' },
      },
      text: {
        color: 'light-dark(#1f2a37, {surface.0})',
        // Same as --color-muted: 4.5:1 on the grey page background.
        mutedColor: 'light-dark(#646c79, {surface.400})',
      },
      // A light backdrop like the localize app: the page stays visible behind
      // dialogs and drawers.
      mask: {
        background: 'light-dark(rgba(0,0,0,0.12), rgba(0,0,0,0.5))',
      },
      highlight: {
        color: 'light-dark(var(--color-primary-strong), rgba(255,255,255,.87))',
      },
    },
    components: {
      button: {
        outlined: {
          primary: { color: 'light-dark(var(--color-primary-strong), {primary.color})' },
          danger: {
            color: 'light-dark({red.600}, {red.400})',
            borderColor: 'light-dark({red.300}, {red.700})',
          },
        },
        text: {
          primary: { color: 'light-dark(var(--color-primary-strong), {primary.color})' },
          danger: { color: 'light-dark({red.600}, {red.400})' },
        },
        link: {
          color: 'light-dark(var(--color-primary-strong), {primary.color})',
          hoverColor: 'light-dark(var(--color-primary-strong), {primary.color})',
        },
      },
      badge: {
        danger: { background: 'light-dark({red.600}, {red.400})' },
      },
      // Typography aligned to the scale: titles semibold, labels medium (Aura's
      // button default), text regular.
      tag: {
        root: { fontSize: 'var(--font-size-xs)', fontWeight: 'var(--font-weight-semibold)' },
      },
      // Light grey header row with 13px semibold titles.
      datatable: {
        headerCell: {
          background: 'var(--color-bg)',
          hoverBackground: 'var(--color-bg)',
          color: 'var(--color-text-secondary)',
          hoverColor: 'var(--color-text)',
          padding: '0.5rem 0.75rem',
        },
        columnTitle: {
          fontSize: 'var(--font-size-sm)',
          fontWeight: 'var(--font-weight-semibold)',
        },
        // Compact rows (about 38px with small action buttons). Aura sets the body
        // font weight to a font size by mistake; keep body cells regular.
        bodyCell: { fontWeight: 'var(--font-weight-regular)', padding: '0.3125rem 0.75rem' },
        // The paginator stays at the bottom of the card, so it gets a top border.
        paginatorBottom: { borderWidth: '1px 0 0 0' },
      },
      paginator: {
        root: { padding: '0.3125rem 0.75rem' },
        navButton: { width: '2rem', height: '2rem' },
        currentPageReport: { fontSize: 'var(--font-size-sm)' },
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
      // Unselected select-button labels sit on surface.100; surface.600 keeps 4.5:1.
      togglebutton: {
        root: { color: 'light-dark({surface.600}, {surface.400})' },
      },
    },
  });
}
