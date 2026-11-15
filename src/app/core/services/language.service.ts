import { DOCUMENT, Injectable, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoService } from '@jsverse/transloco';
import { TranslationParams } from '../models/i18n.model';
import { AppOptions, APP_OPTIONS } from '../config/app-options.config';
import { readStorage, writeStorage } from '../utils/storage.utils';

export const LANGUAGE_STORAGE_KEY = 'app.language';

/** The saved language if it is still available, otherwise the default. */
export function readStoredLanguage(options: AppOptions): string {
  const code = readStorage<{ code: string }>(LANGUAGE_STORAGE_KEY).code;
  return options.languages.some((language) => language.code === code)
    ? (code as string)
    : options.defaultLanguage;
}

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly transloco = inject(TranslocoService);
  private readonly document = inject(DOCUMENT);

  readonly languages = inject(APP_OPTIONS).languages;
  readonly current = toSignal(this.transloco.langChanges$, {
    initialValue: this.transloco.getActiveLang(),
  });
  readonly currentOption = computed(
    () => this.languages.find((language) => language.code === this.current()) ?? this.languages[0],
  );
  /** Emits whenever a language's translations finish loading. */
  private readonly loaded = toSignal(this.transloco.selectTranslation());

  /**
   * Signal-friendly translate: use inside `computed()` to build labels that
   * PrimeNG needs as plain strings (menu items, chart labels). Re-runs when
   * the language changes and its file has loaded.
   */
  t(key: string, params?: TranslationParams): string {
    this.loaded();
    return this.transloco.translate<string>(key, params);
  }

  constructor() {
    effect(() => {
      const code = this.current();
      this.document.documentElement.lang = code;
      writeStorage(LANGUAGE_STORAGE_KEY, { code });
    });
  }

  use(code: string): void {
    this.transloco.setActiveLang(code);
  }
}
