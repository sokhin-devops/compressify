import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { ColorPicker } from 'primeng/colorpicker';
import {
  IMAGE_FORMATS,
  IMAGE_FORMAT_LABELS,
  ImageFormat,
} from '../../media/models/image-options.model';
import { CapabilitiesService } from '../../media/services/capabilities.service';
import { MediaWorkspaceComponent } from '../../shared/ui/media-workspace/media-workspace.component';
import {
  PickerOption,
  PresetPickerComponent,
} from '../../shared/ui/preset-picker/preset-picker.component';
import { SettingsPanelComponent } from '../../shared/ui/settings-panel/settings-panel.component';
import { SliderFieldComponent } from '../../shared/ui/slider-field/slider-field.component';
import { ImageConverterStore } from './image-converter.store';

const FORMAT_ICONS: Record<ImageFormat, string> = {
  'image/jpeg': 'pi pi-camera',
  'image/png': 'pi pi-clone',
  'image/webp': 'pi pi-globe',
  'image/avif': 'pi pi-sparkles',
};

/** Converts images between JPEG, PNG, WebP and (where supported) AVIF. */
@Component({
  selector: 'app-image-converter',
  // Fills the content area on wide screens; the file list and settings scroll inside.
  host: { class: 'app-page-fill' },
  imports: [
    FormsModule,
    TranslocoPipe,
    ColorPicker,
    MediaWorkspaceComponent,
    PresetPickerComponent,
    SettingsPanelComponent,
    SliderFieldComponent,
  ],
  template: `
    @let s = settings();
    <app-media-workspace
      [queue]="store.queue"
      accept="image/*"
      dropTitle="imageConvert.dropTitle"
      dropHint="imageConvert.dropHint"
      outputLabel="summary.converted"
      zipName="compressify-converted.zip"
      [showSavings]="false"
    >
      <app-settings-panel settings (reset)="store.reset()">
        <app-preset-picker
          [options]="formats()"
          [value]="s.format"
          (valueChange)="setFormat($event)"
          [label]="'imageConvert.target' | transloco"
        />

        <app-slider-field
          [label]="'imageCompress.quality' | transloco"
          [value]="s.quality"
          (valueChange)="store.update({ quality: $event })"
          [min]="10"
          [max]="100"
          suffix="%"
          [minLabel]="'imageCompress.smaller' | transloco"
          [maxLabel]="
            (s.format === 'image/png' ? 'imageConvert.lossless' : 'imageCompress.better')
              | transloco
          "
        />
        @if (s.format === 'image/png') {
          <p class="app-field-hint -mt-3">{{ 'imageConvert.pngHint' | transloco }}</p>
        }

        @if (s.format === 'image/jpeg') {
          <div class="app-field">
            <span class="app-field-label" id="convert-bg-label">
              {{ 'imageConvert.background' | transloco }}
            </span>
            <div class="flex items-center gap-3">
              <p-colorpicker
                format="hex"
                appendTo="body"
                [ngModel]="s.background"
                (ngModelChange)="setBackground($event)"
                ariaLabelledBy="convert-bg-label"
              />
              <code class="text-sm">{{ s.background }}</code>
            </div>
            <p class="app-field-hint">{{ 'imageConvert.backgroundHint' | transloco }}</p>
          </div>
        }

        <p class="app-note">
          <i class="pi pi-info-circle" aria-hidden="true"></i>
          <span>{{ 'imageConvert.note' | transloco }}</span>
        </p>
      </app-settings-panel>
    </app-media-workspace>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class ImageConverterComponent {
  protected readonly store = inject(ImageConverterStore);
  private readonly capabilities = inject(CapabilitiesService);
  protected readonly settings = this.store.settings;

  protected readonly formats = computed<PickerOption<ImageFormat>[]>(() => {
    const encodable = this.capabilities.encodable();
    return IMAGE_FORMATS.filter((format) => encodable.has(format)).map((format) => ({
      id: format,
      label: `formats.${IMAGE_FORMAT_LABELS[format].toLowerCase()}`,
      description: `formats.card.${IMAGE_FORMAT_LABELS[format].toLowerCase()}`,
      icon: FORMAT_ICONS[format],
    }));
  });

  constructor() {
    // A saved format this browser cannot encode (e.g. AVIF elsewhere) falls back to WebP or JPEG.
    effect(() => {
      if (!this.capabilities.detected()) return;
      const format = this.settings().format;
      const available = this.formats().map((option) => option.id);
      if (available.length > 0 && !available.includes(format)) {
        this.store.update({
          format: available.includes('image/webp') ? 'image/webp' : 'image/jpeg',
        });
      }
    });
  }

  protected setFormat(format: string | undefined): void {
    if (format) this.store.update({ format: format as ImageFormat });
  }

  protected setBackground(value: string | null): void {
    if (!value) return;
    this.store.update({ background: value.startsWith('#') ? value : `#${value}` });
  }
}
