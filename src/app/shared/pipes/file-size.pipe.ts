import { Pipe, PipeTransform, inject } from '@angular/core';
import { LanguageService } from '../../core/services/language.service';
import { formatBytes } from '../../media/utils/format';

/** `{{ bytes | fileSize }}` → "3.21 MB", in the active language. */
@Pipe({ name: 'fileSize', pure: false })
export class FileSizePipe implements PipeTransform {
  private readonly language = inject(LanguageService);
  private lastInput: number | null | undefined;
  private lastLocale = '';
  private lastOutput = '';

  transform(bytes: number | null | undefined): string {
    const locale = this.language.current();
    if (bytes !== this.lastInput || locale !== this.lastLocale) {
      this.lastInput = bytes;
      this.lastLocale = locale;
      this.lastOutput = bytes === null || bytes === undefined ? '–' : formatBytes(bytes, locale);
    }
    return this.lastOutput;
  }
}
