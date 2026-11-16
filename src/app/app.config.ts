import { provideHttpClient, withFetch } from '@angular/common/http';
import {
  ApplicationConfig,
  inject,
  isDevMode,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { provideTransloco } from '@jsverse/transloco';
import { ConfirmationService, MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { createAppPreset } from '../styles/_primeng-theme';
import { DEFAULT_APP_OPTIONS } from './core/config/app-options.config';
import { TranslocoHttpLoader } from './core/i18n/transloco-loader';
import { LanguageService, readStoredLanguage } from './core/services/language.service';
import { PageMetaService } from './core/services/page-meta.service';
import { SplashService } from './core/services/splash.service';
import { readStoredTheme, ThemeService } from './core/services/theme.service';
import { routes } from './app.routes';
import { restoreSavedTools } from './tool-stores';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'top' }),
    ),
    provideHttpClient(withFetch()),
    providePrimeNG({
      ripple: false,
      theme: {
        // Built with the saved primary colour so there is no colour flash on start.
        preset: createAppPreset(readStoredTheme().primary),
        options: {
          darkModeSelector: '.app-dark',
          // Same order as the @layer statement in styles/tailwind.css.
          cssLayer: { name: 'primeng', order: 'theme, base, primeng, components, utilities' },
        },
      },
    }),
    provideTransloco({
      config: {
        availableLangs: DEFAULT_APP_OPTIONS.languages.map((language) => language.code),
        defaultLang: readStoredLanguage(DEFAULT_APP_OPTIONS),
        fallbackLang: DEFAULT_APP_OPTIONS.defaultLanguage,
        missingHandler: { useFallbackTranslation: true },
        reRenderOnLangChange: true,
        prodMode: !isDevMode(),
      },
      loader: TranslocoHttpLoader,
    }),
    MessageService,
    ConfirmationService,
    // Start the services whose effects keep the DOM in sync (theme, <html lang>, title).
    provideAppInitializer(() => {
      inject(ThemeService);
      inject(LanguageService);
      inject(PageMetaService);
      // Keep the start-up screen until the first page is ready, then fade it out.
      inject(SplashService).hideWhenReady();
      // After a reload, bring back this tab's file lists.
      restoreSavedTools();
    }),
  ],
};
