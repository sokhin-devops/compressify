import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { InputNumber } from 'primeng/inputnumber';
import { ImageFormatChoice } from '../../media/models/image-options.model';
import { QUALITY_PRESET_OPTIONS, QualityPreset } from '../../media/models/preset.model';
import { ImageFormatSelectComponent } from '../../shared/ui/image-format-select/image-format-select.component';
import { MediaWorkspaceComponent } from '../../shared/ui/media-workspace/media-workspace.component';
import { PresetPickerComponent } from '../../shared/ui/preset-picker/preset-picker.component';
import { SettingsPanelComponent } from '../../shared/ui/settings-panel/settings-panel.component';
import { SliderFieldComponent } from '../../shared/ui/slider-field/slider-field.component';
import { ImageCompressorStore } from './image-compressor.store';

/**
 * Image compressor: presets (or custom quality, maximum size and target file
 * size) and output format. Processing runs in the image worker pool.
 */
@Component({
  selector: 'app-image-compressor',
  // Fills the content area on wide screens; the file list and settings scroll inside.
  host: { class: 'app-page-fill' },
  imports: [
    FormsModule,
    TranslocoPipe,
    InputNumber,
    ImageFormatSelectComponent,
    MediaWorkspaceComponent,
    PresetPickerComponent,
    SettingsPanelComponent,
    SliderFieldComponent,
  ],
  templateUrl: './image-compressor.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class ImageCompressorComponent {
  protected readonly store = inject(ImageCompressorStore);

  protected readonly presets = QUALITY_PRESET_OPTIONS;
  protected readonly settings = this.store.settings;
  protected readonly custom = computed(() => this.settings().preset === 'custom');
  /** A target size needs a lossy format; PNG output is quantized instead. */
  protected readonly targetDisabled = computed(() => this.settings().format === 'image/png');

  protected setPreset(preset: string | undefined): void {
    if (preset) this.store.update({ preset: preset as QualityPreset });
  }

  protected setFormat(format: ImageFormatChoice): void {
    this.store.update({ format });
  }
}
