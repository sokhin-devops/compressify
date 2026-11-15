import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type StatTone = 'peach' | 'teal' | 'lavender' | 'sky' | 'mint' | 'pink';

/** Pastel card with an icon, a label and a value. */
@Component({
  selector: 'app-stat-card',
  templateUrl: './stat-card.component.html',
  styleUrl: './stat-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatCardComponent {
  readonly icon = input.required<string>();
  /** Already translated text. */
  readonly label = input.required<string>();
  readonly value = input.required<string | number>();
  readonly tone = input<StatTone>('peach');
}
