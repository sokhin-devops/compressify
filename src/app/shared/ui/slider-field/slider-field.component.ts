import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Slider } from 'primeng/slider';

let nextSliderId = 0;

/** Labelled slider with the current value shown next to the label. */
@Component({
  selector: 'app-slider-field',
  imports: [FormsModule, Slider],
  template: `
    <div class="app-field">
      <div class="flex items-baseline justify-between gap-2">
        <span class="app-field-label" [id]="labelId">{{ label() }}</span>
        <span class="slider-value">{{ display() ?? value() + suffix() }}</span>
      </div>
      <p-slider
        [ngModel]="value()"
        (ngModelChange)="value.set($event)"
        [min]="min()"
        [max]="max()"
        [step]="step()"
        [disabled]="disabled()"
        [ariaLabelledBy]="labelId"
        class="mx-1.5 my-2"
      />
      @if (minLabel() || maxLabel()) {
        <div class="flex justify-between text-xs text-app-muted">
          <span>{{ minLabel() }}</span>
          <span>{{ maxLabel() }}</span>
        </div>
      }
    </div>
  `,
  styles: `
    .slider-value {
      color: var(--color-primary-strong);
      font-weight: var(--font-weight-semibold);
      font-variant-numeric: tabular-nums;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SliderFieldComponent {
  /** Already translated. */
  readonly label = input.required<string>();
  readonly value = model.required<number>();
  readonly min = input(0);
  readonly max = input(100);
  readonly step = input(1);
  readonly suffix = input('');
  /** Replaces the shown value (already translated), e.g. "CRF 28 · smaller". */
  readonly display = input<string>();
  readonly minLabel = input<string>();
  readonly maxLabel = input<string>();
  readonly disabled = input(false);

  protected readonly labelId = `slider-field-${nextSliderId++}`;
}
