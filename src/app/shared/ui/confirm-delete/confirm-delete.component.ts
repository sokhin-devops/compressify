import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { CONFIRM_DELETE_KEY } from './confirm-delete.service';

/** Place once (the shell does). Open it with ConfirmDeleteService.ask(). */
@Component({
  selector: 'app-confirm-delete',
  imports: [ConfirmDialog],
  template: `<p-confirmdialog
    [key]="key"
    [style]="{ width: '26rem' }"
    [breakpoints]="{ '575px': '92vw' }"
  />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmDeleteComponent {
  protected readonly key = CONFIRM_DELETE_KEY;
}
