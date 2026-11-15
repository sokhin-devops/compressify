import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { QUALITY_PRESET_OPTIONS } from '../../media/models/preset.model';
import { EngineStatusComponent } from '../../shared/ui/engine-status/engine-status.component';
import { ImageFormatSelectComponent } from '../../shared/ui/image-format-select/image-format-select.component';
import { MediaWorkspaceComponent } from '../../shared/ui/media-workspace/media-workspace.component';
import {
  PickerOption,
  PresetPickerComponent,
} from '../../shared/ui/preset-picker/preset-picker.component';
import { SettingsPanelComponent } from '../../shared/ui/settings-panel/settings-panel.component';
import { BatchPreset, BatchStore } from './batch.store';

/** The three presets without descriptions, compact enough for one row. */
const PRESETS: PickerOption<BatchPreset>[] = QUALITY_PRESET_OPTIONS.filter(
  (option) => option.id !== 'custom',
).map(({ id, label, icon }) => ({ id: id as BatchPreset, label, icon }));

@Component({
  selector: 'app-batch',
  imports: [
    TranslocoPipe,
    EngineStatusComponent,
    ImageFormatSelectComponent,
    MediaWorkspaceComponent,
    PresetPickerComponent,
    SettingsPanelComponent,
  ],
  template: `
    @let s = store.settings();
    @let counts = store.counts();
    <app-media-workspace
      [queue]="store.queue"
      accept="image/*,video/*,.mkv,.mov,.avi,.wmv,.flv,.m4v,.3gp,.ts,.mts"
      dropTitle="batch.dropTitle"
      dropHint="batch.dropHint"
      outputLabel="summary.compressed"
      zipName="compressify-batch.zip"
    >
      <app-settings-panel settings (reset)="store.reset()">
        <p class="app-note">
          <i class="pi pi-info-circle" aria-hidden="true"></i>
          <span>{{ 'batch.intro' | transloco }}</span>
        </p>

        <section class="flex flex-col gap-3" aria-labelledby="batch-images">
          <h3 id="batch-images" class="section-heading">
            <i class="pi pi-image" aria-hidden="true"></i>{{ 'batch.images' | transloco }}
            <span class="count">{{ counts.images }}</span>
          </h3>
          <app-preset-picker
            [options]="presets"
            [columns]="3"
            [value]="s.imagePreset"
            (valueChange)="store.update({ imagePreset: $any($event) })"
            [label]="'batch.imagePreset' | transloco"
          />
          <app-image-format-select
            [value]="s.imageFormat"
            (valueChange)="store.update({ imageFormat: $event })"
          />
        </section>

        <section class="flex flex-col gap-3" aria-labelledby="batch-videos">
          <h3 id="batch-videos" class="section-heading">
            <i class="pi pi-video" aria-hidden="true"></i>{{ 'batch.videos' | transloco }}
            <span class="count">{{ counts.videos }}</span>
          </h3>
          <app-preset-picker
            [options]="presets"
            [columns]="3"
            [value]="s.videoPreset"
            (valueChange)="store.update({ videoPreset: $any($event) })"
            [label]="'batch.videoPreset' | transloco"
          />
          <p class="app-field-hint">{{ 'batch.videoHint' | transloco }}</p>
          @if (counts.videos > 0) {
            <app-engine-status />
          }
        </section>
      </app-settings-panel>
    </app-media-workspace>
  `,
  styles: `
    .section-heading {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      margin: 0;
      padding-top: 0.75rem;
      border-top: 1px solid var(--color-border);
      font-size: var(--font-size-sm);
      font-weight: var(--font-weight-semibold);
    }
    .section-heading i {
      color: var(--color-primary-strong);
    }
    .count {
      margin-left: auto;
      padding: 0 0.5rem;
      border-radius: 999px;
      background: var(--color-bg);
      color: var(--color-text-secondary);
      font-size: var(--font-size-xs);
      font-variant-numeric: tabular-nums;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class BatchComponent {
  protected readonly store = inject(BatchStore);
  protected readonly presets = PRESETS;
}
