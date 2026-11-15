import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { Button } from 'primeng/button';
import { ProgressBar } from 'primeng/progressbar';
import { Tag } from 'primeng/tag';
import { Tooltip } from 'primeng/tooltip';
import { MediaJob } from '../../../media/models/media-job.model';
import { splitFileName } from '../../../media/utils/file-name';
import { savedRatio } from '../../../media/utils/format';
import { DurationPipe } from '../../pipes/duration.pipe';
import { FileSizePipe } from '../../pipes/file-size.pipe';

type TagSeverity = 'success' | 'secondary' | 'info' | 'warn' | 'danger' | 'contrast';

/** "JPEG", "MP4", "MOV"…, from the MIME type or the extension. */
export function formatLabel(file: { name: string; type: string }): string {
  const fromMime = file.type
    .split('/')[1]
    ?.replace(/^(x-|vnd\.)/, '')
    .replace('quicktime', 'mov');
  const label = fromMime && fromMime.length <= 5 ? fromMime : splitFileName(file.name).extension;
  return (label === 'jpeg' ? 'jpg' : label || '?').toUpperCase();
}

/** Rows of jobs with thumbnail, sizes, savings, progress, status and actions. */
@Component({
  selector: 'app-job-list',
  imports: [TranslocoPipe, Button, ProgressBar, Tag, Tooltip, FileSizePipe, DurationPipe],
  templateUrl: './job-list.component.html',
  styleUrl: './job-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JobListComponent {
  readonly jobs = input.required<readonly MediaJob[]>();
  /** Options signature of the current settings, to flag results made with older ones. */
  readonly optionsKey = input<string>();
  /** Show "% saved" (compressors) or just the new size (converters). */
  readonly showSavings = input(true);

  readonly preview = output<MediaJob>();
  readonly download = output<MediaJob>();
  readonly retry = output<MediaJob>();
  readonly cancel = output<MediaJob>();
  readonly remove = output<MediaJob>();

  protected readonly formatLabel = formatLabel;

  protected percent(job: MediaJob): number {
    return Math.round(job.progress * 100);
  }

  protected savedLabel(job: MediaJob): string {
    if (!job.result) return '';
    const ratio = savedRatio(job.file.size, job.result.size);
    const pct = Math.round(Math.abs(ratio) * 100);
    if (pct === 0) return '±0%';
    return ratio > 0 ? `−${pct}%` : `+${pct}%`;
  }

  protected savedSeverity(job: MediaJob): TagSeverity {
    return job.result && job.result.size < job.file.size ? 'success' : 'secondary';
  }

  protected isOutdated(job: MediaJob): boolean {
    const key = this.optionsKey();
    return job.status === 'done' && key !== undefined && job.optionsKey !== key;
  }
}
