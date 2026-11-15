import { Injectable, inject } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { TranslationParams } from '../../../core/models/i18n.model';
import { ConfirmationService } from 'primeng/api';

export const CONFIRM_DELETE_KEY = 'app-confirm-delete';

export interface ConfirmDeleteOptions {
  /** Translation keys. */
  header?: string;
  message?: string;
  acceptLabel?: string;
  /** Parameters for the message translation. */
  params?: TranslationParams;
  icon?: string;
}

/** Opens the shared <app-confirm-delete> dialog and resolves to true when the user confirms. */
@Injectable({ providedIn: 'root' })
export class ConfirmDeleteService {
  private readonly confirmation = inject(ConfirmationService);
  private readonly transloco = inject(TranslocoService);

  ask(options: ConfirmDeleteOptions = {}): Promise<boolean> {
    const t = (key: string, params?: TranslationParams) =>
      this.transloco.translate<string>(key, params);
    return new Promise((resolve) => {
      this.confirmation.confirm({
        key: CONFIRM_DELETE_KEY,
        header: t(options.header ?? 'confirm.deleteHeader'),
        message: t(options.message ?? 'confirm.deleteMessage', options.params),
        icon: options.icon ?? 'pi pi-exclamation-triangle',
        acceptLabel: t(options.acceptLabel ?? 'common.delete'),
        rejectLabel: t('common.cancel'),
        acceptButtonProps: { severity: 'danger' },
        rejectButtonProps: { severity: 'secondary', outlined: true },
        defaultFocus: 'reject',
        accept: () => resolve(true),
        reject: () => resolve(false),
      });
    });
  }
}
