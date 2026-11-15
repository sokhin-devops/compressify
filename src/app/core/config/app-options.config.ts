import { InjectionToken, isDevMode } from '@angular/core';
import { HeaderTextMode, LanguageOption, LayoutMode } from '../models/layout.model';

export interface AppOptions {
  /** Translation key for the product name shown next to the logo. */
  appName: string;
  /** Languages offered in the header. The language button hides when there is only one. */
  languages: LanguageOption[];
  defaultLanguage: string;
  defaultLayoutMode: LayoutMode;
  /**
   * Header text colour. 'light' (white) matches the design (about 4.2:1 on the
   * default #2a8f06). 'auto' switches to dark text when white would be hard to
   * read on a lighter primary colour.
   */
  headerText: HeaderTextMode;
  /**
   * Theme customizer (header palette button, Settings › Appearance): colour,
   * dark mode and layout. When off, saved choices are ignored and everyone gets
   * the default colour, light mode and `defaultLayoutMode`.
   */
  themeCustomizer: boolean;
  /** How many main menu items the mobile bottom bar shows before "More". */
  bottomBarItemCount: number;
  /** Permission that shows the settings gear in the header. */
  settingsPermission: string;
}

export const DEFAULT_APP_OPTIONS: AppOptions = {
  appName: 'app.name',
  // Add a language here and a matching public/i18n/<code>.json to offer it.
  languages: [
    { code: 'en', short: 'EN', name: 'English' },
    { code: 'km', short: 'KM', name: 'ខ្មែរ' },
  ],
  defaultLanguage: 'en',
  defaultLayoutMode: 'top',
  headerText: 'light',
  // Local development only (ng serve). Production builds (ng build) hide it.
  themeCustomizer: isDevMode(),
  bottomBarItemCount: 4,
  settingsPermission: 'settings.view',
};

export const APP_OPTIONS = new InjectionToken<AppOptions>('APP_OPTIONS', {
  providedIn: 'root',
  factory: () => DEFAULT_APP_OPTIONS,
});

/**
 * PrimeNG 22 verifies a PrimeUI license key at startup and shows a small
 * "Invalid PrimeUI License" badge when none is configured.
 * Paste your key here (or load it from your environment) to remove it.
 */
export const PRIMEUI_LICENSE_KEY = '';
