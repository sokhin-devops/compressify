import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { MessageService } from 'primeng/api';
import { Button } from 'primeng/button';
import { LanguageService } from '../../core/services/language.service';
import { SettingsLayoutComponent } from '../../layout/settings-layout/settings-layout.component';
import { HistoryService } from '../../media/services/history.service';
import { PreferencesService } from '../../media/services/preferences.service';
import { ConfirmDeleteService } from '../../shared/ui/confirm-delete/confirm-delete.service';

/** Settings frame from the layout reference, with "Clear saved data" in its footer. */
@Component({
  selector: 'app-settings-page',
  imports: [TranslocoPipe, Button, SettingsLayoutComponent],
  template: `
    <app-settings-layout>
      <p-button
        footerAction
        [label]="'settings.clearData' | transloco"
        icon="pi pi-trash"
        severity="danger"
        [outlined]="true"
        [fluid]="true"
        styleClass="clear-data-button"
        (onClick)="clearData()"
      />
    </app-settings-layout>
  `,
  // One line, icon and label centred together, in every language.
  styles: `
    :host ::ng-deep .clear-data-button {
      white-space: nowrap;
      overflow: hidden;
    }
    :host ::ng-deep .clear-data-button .p-button-label {
      overflow: hidden;
      text-overflow: ellipsis;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'app-page-fill' },
})
export default class SettingsPageComponent {
  private readonly confirm = inject(ConfirmDeleteService);
  private readonly messages = inject(MessageService);
  private readonly language = inject(LanguageService);
  private readonly history = inject(HistoryService);
  private readonly preferences = inject(PreferencesService);

  protected async clearData(): Promise<void> {
    const confirmed = await this.confirm.ask({
      header: 'settings.clearData',
      message: 'settings.clearDataMessage',
      acceptLabel: 'settings.clearDataConfirm',
      icon: 'pi pi-trash',
    });
    if (!confirmed) return;
    this.history.clear();
    this.preferences.reset();
    this.messages.add({
      severity: 'success',
      summary: this.language.t('settings.clearData'),
      detail: this.language.t('settings.clearDataDone'),
    });
  }
}
