import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { Select } from 'primeng/select';
import { LanguageService } from '../../core/services/language.service';
import { QUALITY_PRESET_OPTIONS, QualityPreset } from '../../media/models/preset.model';
import { VideoCompressSettings } from '../../media/video/video-presets';
import { EngineStatusComponent } from '../../shared/ui/engine-status/engine-status.component';
import { MediaWorkspaceComponent } from '../../shared/ui/media-workspace/media-workspace.component';
import { PresetPickerComponent } from '../../shared/ui/preset-picker/preset-picker.component';
import { SettingsPanelComponent } from '../../shared/ui/settings-panel/settings-panel.component';
import { SliderFieldComponent } from '../../shared/ui/slider-field/slider-field.component';
import { VideoCompressorStore } from './video-compressor.store';
import {
  AUDIO_CHOICES,
  Choice,
  FPS_CHOICES,
  RESOLUTION_CHOICES,
  SPEED_CHOICES,
} from './video-options';

/** Video compressor: H.264/AAC MP4 with presets or custom CRF, size, frame rate, speed and audio. */
@Component({
  selector: 'app-video-compressor',
  // Fills the content area on wide screens; the file list and settings scroll inside.
  host: { class: 'app-page-fill' },
  imports: [
    FormsModule,
    TranslocoPipe,
    Select,
    EngineStatusComponent,
    MediaWorkspaceComponent,
    PresetPickerComponent,
    SettingsPanelComponent,
    SliderFieldComponent,
  ],
  templateUrl: './video-compressor.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class VideoCompressorComponent {
  protected readonly store = inject(VideoCompressorStore);
  private readonly language = inject(LanguageService);
  protected readonly settings = this.store.settings;
  protected readonly presets = QUALITY_PRESET_OPTIONS;
  protected readonly custom = computed(() => this.settings().preset === 'custom');

  /** Select options with translated labels (PrimeNG needs plain strings). */
  private translate<T>(choices: Choice<T>[]) {
    return computed(() =>
      choices.map((c) => ({ value: c.value, label: this.language.t(c.label) })),
    );
  }
  protected readonly resolutions = this.translate(RESOLUTION_CHOICES);
  protected readonly frameRates = this.translate(FPS_CHOICES);
  protected readonly speeds = this.translate(SPEED_CHOICES);
  protected readonly audioModes = this.translate(AUDIO_CHOICES);

  protected readonly crfDisplay = computed(() => {
    const crf = this.settings().crf;
    const key =
      crf <= 21
        ? 'video.crfBest'
        : crf <= 26
          ? 'video.crfHigh'
          : crf <= 31
            ? 'video.crfBalanced'
            : 'video.crfSmall';
    return `CRF ${crf} · ${this.language.t(key)}`;
  });

  protected setPreset(preset: string | undefined): void {
    if (preset) this.store.update({ preset: preset as QualityPreset });
  }

  protected set<K extends keyof VideoCompressSettings>(
    key: K,
    value: VideoCompressSettings[K],
  ): void {
    this.store.update({ [key]: value } as Partial<VideoCompressSettings>);
  }
}
