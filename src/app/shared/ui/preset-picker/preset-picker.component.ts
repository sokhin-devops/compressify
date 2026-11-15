import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  model,
} from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

export interface PickerOption<T extends string = string> {
  id: T;
  /** Translation keys. */
  label: string;
  description?: string;
  icon?: string;
}

/**
 * Card-style radio group for presets and output formats. Arrow keys move the
 * selection, as in a native radio group.
 */
@Component({
  selector: 'app-preset-picker',
  imports: [TranslocoPipe],
  template: `
    <div
      class="picker"
      role="radiogroup"
      [attr.aria-label]="label()"
      [style.--picker-columns]="columns()"
      (keydown)="onKeydown($event)"
    >
      @for (option of options(); track option.id) {
        @let selected = option.id === value();
        <button
          type="button"
          role="radio"
          class="picker-option"
          [class.is-selected]="selected"
          [attr.aria-checked]="selected"
          [tabindex]="selected || (!value() && $first) ? 0 : -1"
          (click)="value.set(option.id)"
        >
          @if (option.icon) {
            <i class="picker-icon" [class]="option.icon" aria-hidden="true"></i>
          }
          <span class="picker-text">
            <span class="picker-label">{{ option.label | transloco }}</span>
            @if (option.description) {
              <span class="picker-description">{{ option.description | transloco }}</span>
            }
          </span>
          @if (selected) {
            <i class="pi pi-check-circle picker-check" aria-hidden="true"></i>
          }
        </button>
      }
    </div>
  `,
  styleUrl: './preset-picker.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PresetPickerComponent {
  readonly options = input.required<readonly PickerOption[]>();
  readonly value = model<string>();
  /** Accessible name of the group (already translated). */
  readonly label = input.required<string>();
  readonly columns = input(2);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected onKeydown(event: KeyboardEvent): void {
    const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    const options = this.options();
    const index = Math.max(
      0,
      options.findIndex((option) => option.id === this.value()),
    );
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? options.length - 1
          : (index +
              (event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1) +
              options.length) %
            options.length;
    const option = options[next];
    if (!option) return;
    this.value.set(option.id);
    this.host.nativeElement.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
  }
}
