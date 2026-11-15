import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { ProgressBar } from 'primeng/progressbar';
import { JobSummary } from '../../../media/queue/job-summary';
import { FileSizePipe } from '../../pipes/file-size.pipe';

/** Totals for a queue: progress, input and output size, and how much was saved. */
@Component({
  selector: 'app-savings-summary',
  imports: [TranslocoPipe, ProgressBar, FileSizePipe],
  template: `
    @let s = summary();
    <section class="app-card summary" [attr.aria-label]="'summary.label' | transloco">
      <div class="summary-progress">
        <p class="summary-count">
          {{ 'summary.done' | transloco: { done: s.done, total: s.total - s.cancelled } }}
          @if (s.failed > 0) {
            <span class="summary-failed">{{
              'summary.failed' | transloco: { count: s.failed }
            }}</span>
          }
        </p>
        <p-progressbar
          [value]="progressPercent()"
          [showValue]="false"
          [ariaLabel]="'summary.progress' | transloco"
          styleClass="summary-bar"
        />
      </div>
      <dl class="summary-metrics">
        <div>
          <dt>{{ 'summary.original' | transloco }}</dt>
          <dd>{{ s.doneInputBytes | fileSize }}</dd>
        </div>
        <div>
          <dt>{{ outputLabel() | transloco }}</dt>
          <dd>{{ s.doneOutputBytes | fileSize }}</dd>
        </div>
        @if (showSavings()) {
          <div class="is-saved" [class.is-negative]="s.savedBytes < 0">
            <dt>{{ (s.savedBytes < 0 ? 'summary.grew' : 'summary.saved') | transloco }}</dt>
            <dd>
              {{ absSaved() | fileSize }}
              <span class="summary-ratio">{{ ratioPercent() }}%</span>
            </dd>
          </div>
        }
      </dl>
    </section>
  `,
  styleUrl: './savings-summary.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SavingsSummaryComponent {
  readonly summary = input.required<JobSummary>();
  readonly showSavings = input(true);
  /** Translation key for the output column ("Compressed", "Converted"…). */
  readonly outputLabel = input('summary.output');

  protected readonly progressPercent = computed(() => Math.round(this.summary().progress * 100));
  protected readonly absSaved = computed(() => Math.abs(this.summary().savedBytes));
  protected readonly ratioPercent = computed(() =>
    Math.round(Math.abs(this.summary().savedRatio) * 100),
  );
}
