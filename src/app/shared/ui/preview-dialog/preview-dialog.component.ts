import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { Button } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { SelectButton } from 'primeng/selectbutton';
import { MediaJob } from '../../../media/models/media-job.model';
import { savedRatio } from '../../../media/utils/format';
import { FileSizePipe } from '../../pipes/file-size.pipe';
import { CompareSliderComponent } from '../compare-slider/compare-slider.component';

type ImageView = 'slider' | 'side';

/**
 * Original vs result. Images: a before/after slider or side by side.
 * Video, GIF and audio results: native players next to each other. Uses the
 * job's existing object URLs, so opening it allocates nothing to clean up.
 */
@Component({
  selector: 'app-preview-dialog',
  imports: [
    FormsModule,
    TranslocoPipe,
    Button,
    Dialog,
    SelectButton,
    FileSizePipe,
    CompareSliderComponent,
  ],
  templateUrl: './preview-dialog.component.html',
  styleUrl: './preview-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PreviewDialogComponent {
  /** The job to show; null closes the dialog. */
  readonly job = model<MediaJob | null>(null);
  readonly afterLabel = input('preview.compressed');
  readonly download = output<MediaJob>();

  protected readonly view = signal<ImageView>('slider');
  protected readonly views = [
    { value: 'slider', label: 'preview.slider', icon: 'pi pi-arrows-h' },
    { value: 'side', label: 'preview.sideBySide', icon: 'pi pi-pause' },
  ];

  protected readonly visible = computed(() => this.job() !== null);
  protected readonly resultType = computed(() => this.job()?.result?.blob.type ?? '');
  protected readonly resultIsImage = computed(() => this.resultType().startsWith('image/'));
  protected readonly resultIsAudio = computed(() => this.resultType().startsWith('audio/'));
  /** Both sides are images and have the same aspect, so the slider lines up. */
  protected readonly canSlide = computed(() => {
    const job = this.job();
    if (!job || job.kind !== 'image' || !this.resultIsImage()) return false;
    const { width, height } = job.info;
    const result = job.result;
    if (!width || !height || !result?.width || !result.height) return true;
    return Math.abs(width / height - result.width / result.height) < 0.01;
  });
  protected readonly savedPercent = computed(() => {
    const job = this.job();
    return job?.result ? Math.round(savedRatio(job.file.size, job.result.size) * 100) : 0;
  });

  protected onVisibleChange(visible: boolean): void {
    if (!visible) this.job.set(null);
  }
}
