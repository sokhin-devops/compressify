import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { Button } from 'primeng/button';

let nextPanelId = 0;

/** Card for a tool's settings: title, optional reset button and the form. */
@Component({
  selector: 'app-settings-panel',
  imports: [TranslocoPipe, Button],
  template: `
    <section class="app-card panel" [attr.aria-labelledby]="titleId">
      <header class="panel-header">
        <h2 class="panel-title" [id]="titleId">
          <i class="pi pi-sliders-h" aria-hidden="true"></i>{{ title() | transloco }}
        </h2>
        @if (resettable()) {
          <p-button
            [label]="'common.reset' | transloco"
            icon="pi pi-undo"
            severity="secondary"
            [text]="true"
            size="small"
            (onClick)="reset.emit()"
          />
        }
      </header>
      <div class="panel-body">
        <ng-content />
      </div>
    </section>
  `,
  styles: `
    /* When the parent limits the height (wide tool pages), the card fills it
       and only the form scrolls under a fixed header. */
    :host {
      display: flex;
      flex-direction: column;
      min-height: 0;
    }
    .panel {
      display: flex;
      flex-direction: column;
      flex: 1 1 auto;
      min-height: 0;
    }
    .panel-header {
      flex: none;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
      min-height: 3rem;
      padding: 0.25rem 0.5rem 0.25rem 1rem;
      border-bottom: 1px solid var(--color-border);
    }
    .panel-title {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      margin: 0;
      font-size: var(--font-size-md);
      line-height: var(--line-height-md);
      font-weight: var(--font-weight-semibold);
    }
    .panel-title i {
      color: var(--color-primary-strong);
      font-size: 0.875rem;
    }
    .panel-body {
      display: flex;
      flex-direction: column;
      gap: 1.125rem;
      flex: 1 1 auto;
      min-height: 0;
      overflow-y: auto;
      overscroll-behavior: contain;
      padding: 1rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettingsPanelComponent {
  /** Translation key. */
  readonly title = input('workspace.settings');
  readonly resettable = input(true);
  readonly reset = output<void>();

  protected readonly titleId = `settings-panel-${nextPanelId++}`;
}
