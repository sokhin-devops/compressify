import { ChangeDetectionStrategy, Component, computed, inject, input, model } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { Select } from 'primeng/select';
import { LanguageService } from '../../../core/services/language.service';
import {
  IMAGE_FORMATS,
  IMAGE_FORMAT_LABELS,
  ImageFormatChoice,
} from '../../../media/models/image-options.model';
import { CapabilitiesService } from '../../../media/services/capabilities.service';

let nextSelectId = 0;

/** Output format picker listing only the formats this browser can encode. */
@Component({
  selector: 'app-image-format-select',
  imports: [FormsModule, TranslocoPipe, Select],
  template: `
    <div class="app-field">
      <label class="app-field-label" [for]="inputId">{{ label() | transloco }}</label>
      <p-select
        [inputId]="inputId"
        [options]="options()"
        optionLabel="label"
        optionValue="value"
        [ngModel]="value()"
        (ngModelChange)="value.set($event)"
        class="w-full"
      />
      <p class="app-field-hint">{{ hint() | transloco }}</p>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ImageFormatSelectComponent {
  readonly value = model.required<ImageFormatChoice>();
  readonly includeOriginal = input(true);
  /** Translation key. */
  readonly label = input('formats.output');

  private readonly capabilities = inject(CapabilitiesService);
  private readonly language = inject(LanguageService);
  protected readonly inputId = `image-format-${nextSelectId++}`;

  protected readonly options = computed(() => {
    const encodable = this.capabilities.encodable();
    const formats = IMAGE_FORMATS.filter((format) => encodable.has(format)).map((format) => ({
      value: format as ImageFormatChoice,
      label: IMAGE_FORMAT_LABELS[format],
    }));
    return this.includeOriginal()
      ? [
          { value: 'original' as ImageFormatChoice, label: this.language.t('formats.original') },
          ...formats,
        ]
      : formats;
  });

  protected readonly hint = computed(() => {
    const value = this.value();
    return value === 'original'
      ? 'formats.hint.original'
      : `formats.hint.${IMAGE_FORMAT_LABELS[value].toLowerCase()}`;
  });
}
