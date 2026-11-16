import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { Button } from 'primeng/button';
import { InputNumber } from 'primeng/inputnumber';
import { SelectButton } from 'primeng/selectbutton';
import { ToggleSwitch } from 'primeng/toggleswitch';
import { Tooltip } from 'primeng/tooltip';
import { ImageResizeSettings } from '../../media/image/image-presets';
import { ImageFormatSelectComponent } from '../../shared/ui/image-format-select/image-format-select.component';
import { MediaWorkspaceComponent } from '../../shared/ui/media-workspace/media-workspace.component';
import { SettingsPanelComponent } from '../../shared/ui/settings-panel/settings-panel.component';
import { SliderFieldComponent } from '../../shared/ui/slider-field/slider-field.component';
import { ImageResizerStore } from './image-resizer.store';

interface SizePreset {
  label: string;
  width: number;
  height: number;
}

/** Common target sizes (labels are translation keys). */
const SIZE_PRESETS: SizePreset[] = [
  { label: 'resize.preset4k', width: 3840, height: 2160 },
  { label: 'resize.presetFullHd', width: 1920, height: 1080 },
  { label: 'resize.presetHd', width: 1280, height: 720 },
  { label: 'resize.presetSquare', width: 1080, height: 1080 },
  { label: 'resize.presetStory', width: 1080, height: 1920 },
  { label: 'resize.presetThumbnail', width: 320, height: 320 },
];

/** Resizes images to fit a box, fill an exact size (crop) or by percentage. */
@Component({
  selector: 'app-image-resizer',
  // Fills the content area on wide screens; the file list and settings scroll inside.
  host: { class: 'app-page-fill' },
  imports: [
    FormsModule,
    TranslocoPipe,
    Button,
    InputNumber,
    SelectButton,
    ToggleSwitch,
    Tooltip,
    ImageFormatSelectComponent,
    MediaWorkspaceComponent,
    SettingsPanelComponent,
    SliderFieldComponent,
  ],
  templateUrl: './image-resizer.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class ImageResizerComponent {
  protected readonly store = inject(ImageResizerStore);
  protected readonly settings = this.store.settings;
  protected readonly sizePresets = SIZE_PRESETS;

  protected readonly modes = [
    { value: 'fit', label: 'resize.fit', icon: 'pi pi-window-minimize' },
    { value: 'cover', label: 'resize.cover', icon: 'pi pi-stop' },
    { value: 'percent', label: 'resize.percent', icon: 'pi pi-percentage' },
  ];

  protected readonly modeHint = computed(() => `resize.${this.settings().mode}Hint`);
  protected readonly coverIncomplete = computed(() => {
    const s = this.settings();
    return s.mode === 'cover' && (!s.width || !s.height);
  });

  protected setMode(mode: ImageResizeSettings['mode'] | null): void {
    if (mode) this.store.update({ mode });
  }

  protected applyPreset(preset: SizePreset): void {
    this.store.update({ width: preset.width, height: preset.height });
  }

  protected isPresetActive(preset: SizePreset): boolean {
    const s = this.settings();
    return s.width === preset.width && s.height === preset.height;
  }

  protected swap(): void {
    const { width, height } = this.settings();
    this.store.update({ width: height, height: width });
  }
}
