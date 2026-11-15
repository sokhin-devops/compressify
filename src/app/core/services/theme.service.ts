import {
  ApplicationRef,
  DOCUMENT,
  Injectable,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { updatePreset } from '@primeuix/themes';
import { primarySemantic } from '../../../styles/_primeng-theme';
import { APP_OPTIONS, DEFAULT_APP_OPTIONS } from '../config/app-options.config';
import { DEFAULT_PRIMARY } from '../config/theme.config';
import { HeaderTextMode } from '../models/layout.model';
import {
  DARK_TEXT,
  LIGHT_TEXT,
  buildPalette,
  mixColors,
  normalizeHex,
  pickOnColor,
  pickReadableShade,
} from '../utils/color.utils';
import { readStorage, writeStorage } from '../utils/storage.utils';

export const THEME_STORAGE_KEY = 'app.theme';

/** Saved theme. `vars` lets the inline script in index.html paint the right colours before Angular starts. */
export interface StoredTheme {
  primary: string;
  dark: boolean;
  vars: Record<string, string>;
}

const DARK_SURFACE = '#111827';
/** Length of the dark mode reveal; matches the feel of the other UI transitions. */
const THEME_SWITCH_MS = 550;

/** A screen point (CSS pixels) the dark mode reveal grows from, usually the switch. */
export interface ThemeSwitchOrigin {
  x: number;
  y: number;
}

/**
 * The saved theme, or the defaults when the theme customizer is off (production):
 * users cannot change the theme there, so an old saved choice must not stick.
 */
export function readStoredTheme(allowStored = DEFAULT_APP_OPTIONS.themeCustomizer): {
  primary: string;
  dark: boolean;
} {
  if (!allowStored) {
    return { primary: DEFAULT_PRIMARY, dark: false };
  }
  const stored = readStorage<StoredTheme>(THEME_STORAGE_KEY);
  const primary = typeof stored.primary === 'string' ? normalizeHex(stored.primary) : null;
  return { primary: primary ?? DEFAULT_PRIMARY, dark: stored.dark === true };
}

/** The runtime values of the primary-* tokens from _tokens.scss. */
export function themeVariables(
  primary: string,
  dark: boolean,
  headerText: HeaderTextMode = 'auto',
): Record<string, string> {
  const palette = buildPalette(primary);
  const soft = dark ? mixColors(palette[400], DARK_SURFACE, 0.84) : palette[50];
  return {
    '--color-primary': palette[500],
    '--color-primary-600': palette[600],
    '--color-primary-50': soft,
    // Readable on both the surface and the soft primary background.
    '--color-primary-strong': dark
      ? pickReadableShade(palette, soft, [400, 300, 200, 100, 50])
      : pickReadableShade(palette, soft, [600, 700, 800, 900, 950]),
    '--color-on-primary': pickOnColor(palette[500]),
    '--color-header-text':
      headerText === 'light'
        ? LIGHT_TEXT
        : headerText === 'dark'
          ? DARK_TEXT
          : pickOnColor(palette[500]),
  };
}

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly appRef = inject(ApplicationRef);
  private readonly headerText = inject(APP_OPTIONS).headerText;
  // The effect below writes this back, which also replaces stale saved values.
  private readonly initial = readStoredTheme(inject(APP_OPTIONS).themeCustomizer);
  /** The primary colour the PrimeNG preset was last built with. */
  private appliedPrimary = this.initial.primary;

  readonly defaultPrimary = DEFAULT_PRIMARY;
  readonly primaryColor = signal(this.initial.primary);
  readonly darkMode = signal(this.initial.dark);
  readonly palette = computed(() => buildPalette(this.primaryColor()));

  constructor() {
    // Re-colour every PrimeNG component without a reload.
    effect(() => {
      const primary = this.primaryColor();
      if (primary === this.appliedPrimary) {
        return;
      }
      this.appliedPrimary = primary;
      updatePreset({ semantic: { primary: primarySemantic(primary) } });
    });

    // Re-colour the header, Tailwind utilities and SCSS, and persist the choice.
    effect(() => {
      const primary = this.primaryColor();
      const dark = this.darkMode();
      const vars = themeVariables(primary, dark, this.headerText);
      const root = this.document.documentElement;
      for (const [name, value] of Object.entries(vars)) {
        root.style.setProperty(name, value);
      }
      root.classList.toggle('app-dark', dark);
      writeStorage(THEME_STORAGE_KEY, { primary, dark, vars } satisfies StoredTheme);
    });
  }

  /** Applies a colour when it is a valid #RGB / #RRGGBB value. Returns false otherwise. */
  setPrimary(value: string): boolean {
    const hex = normalizeHex(value);
    if (hex) {
      this.primaryColor.set(hex);
    }
    return hex !== null;
  }

  /**
   * Switches light/dark. With an `origin`, the new theme grows out from that point
   * as a circle (View Transitions API), so the whole page changes in one smooth
   * motion instead of each part flipping on its own. Browsers without view
   * transitions, and users who prefer reduced motion, get an instant switch.
   */
  setDarkMode(dark: boolean, origin?: ThemeSwitchOrigin): void {
    if (dark === this.darkMode()) {
      return;
    }
    const view = this.document.defaultView;
    const reduceMotion = view?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true;
    if (!origin || !view || reduceMotion || !this.document.startViewTransition) {
      this.darkMode.set(dark);
      return;
    }

    const transition = this.document.startViewTransition(() => {
      // The browser has captured the old page; apply the new theme right away
      // (tick runs the effect above and re-renders) so it captures the new one.
      this.darkMode.set(dark);
      this.appRef.tick();
    });

    // Far corner distance, so the circle covers the whole screen at the end.
    const radius = Math.hypot(
      Math.max(origin.x, view.innerWidth - origin.x),
      Math.max(origin.y, view.innerHeight - origin.y),
    );
    void transition.ready
      .then(() =>
        this.document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${origin.x}px ${origin.y}px)`,
              `circle(${radius}px at ${origin.x}px ${origin.y}px)`,
            ],
          },
          {
            duration: THEME_SWITCH_MS,
            easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
            pseudoElement: '::view-transition-new(root)',
          },
        ),
      )
      .catch(() => undefined);
  }

  reset(): void {
    this.primaryColor.set(DEFAULT_PRIMARY);
  }
}
