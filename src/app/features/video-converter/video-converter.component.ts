import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { Select } from 'primeng/select';
import { SelectButton } from 'primeng/selectbutton';
import { ToggleSwitch } from 'primeng/toggleswitch';
import { LanguageService } from '../../core/services/language.service';
import {
  VIDEO_TARGETS,
  VideoConvertOptions,
  VideoTarget,
} from '../../media/models/video-options.model';
import { EngineStatusComponent } from '../../shared/ui/engine-status/engine-status.component';
import { MediaWorkspaceComponent } from '../../shared/ui/media-workspace/media-workspace.component';
import {
  PickerOption,
  PresetPickerComponent,
} from '../../shared/ui/preset-picker/preset-picker.component';
import { SettingsPanelComponent } from '../../shared/ui/settings-panel/settings-panel.component';
import { SliderFieldComponent } from '../../shared/ui/slider-field/slider-field.component';
import { RESOLUTION_CHOICES } from '../video-compressor/video-options';
import { VideoConverterStore } from './video-converter.store';

const GIF_WIDTHS = [320, 480, 640, 800, 1024];

/** Converts videos to MP4, WebM, MOV, MKV, animated GIF or MP3 audio. */
@Component({
  selector: 'app-video-converter',
  // Fills the content area on wide screens; the file list and settings scroll inside.
  host: { class: 'app-page-fill' },
  imports: [
    FormsModule,
    TranslocoPipe,
    Select,
    SelectButton,
    ToggleSwitch,
    EngineStatusComponent,
    MediaWorkspaceComponent,
    PresetPickerComponent,
    SettingsPanelComponent,
    SliderFieldComponent,
  ],
  templateUrl: './video-converter.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class VideoConverterComponent {
  protected readonly store = inject(VideoConverterStore);
  private readonly language = inject(LanguageService);
  protected readonly settings = this.store.settings;

  protected readonly targets: PickerOption<VideoTarget>[] = (
    Object.keys(VIDEO_TARGETS) as VideoTarget[]
  ).map((id) => ({
    id,
    label: `formats.${id}`,
    description: VIDEO_TARGETS[id].description,
    icon: VIDEO_TARGETS[id].icon,
  }));

  protected readonly qualities = [
    { value: 'high', label: 'presets.high' },
    { value: 'balanced', label: 'presets.balanced' },
    { value: 'small', label: 'presets.small' },
  ];

  protected readonly resolutions = computed(() =>
    RESOLUTION_CHOICES.map((c) => ({ value: c.value, label: this.language.t(c.label) })),
  );
  protected readonly gifWidths = GIF_WIDTHS.map((width) => ({
    value: width,
    label: `${width} px`,
  }));

  protected readonly target = computed(() => VIDEO_TARGETS[this.settings().target]);
  protected readonly copying = computed(
    () => this.settings().streamCopy && this.target().supportsCopy === true,
  );
  protected readonly showResolution = computed(
    () => !this.copying() && this.settings().target !== 'gif' && this.settings().target !== 'mp3',
  );

  protected setTarget(target: string | undefined): void {
    if (target) this.store.update({ target: target as VideoTarget });
  }

  protected set<K extends keyof VideoConvertOptions>(key: K, value: VideoConvertOptions[K]): void {
    this.store.update({ [key]: value } as Partial<VideoConvertOptions>);
  }
}
