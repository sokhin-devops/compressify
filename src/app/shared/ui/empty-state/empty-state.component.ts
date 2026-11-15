import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Icon, bold title, grey description and an optional [action] slot. */
@Component({
  selector: 'app-empty-state',
  templateUrl: './empty-state.component.html',
  styleUrl: './empty-state.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmptyStateComponent {
  readonly icon = input('pi pi-inbox');
  /** Already translated text. */
  readonly title = input.required<string>();
  /** Already translated text. */
  readonly description = input<string>();
  /** Smaller spacing, for popovers and small cards. */
  readonly compact = input(false);
}
