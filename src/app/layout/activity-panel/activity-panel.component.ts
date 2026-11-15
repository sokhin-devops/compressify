import { ChangeDetectionStrategy, Component, computed, inject, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { ProgressBar } from 'primeng/progressbar';
import { toolById } from '../../core/config/tools.config';
import { ActivityService } from '../../media/services/activity.service';
import { VideoEngineService } from '../../media/video/video-engine.service';
import { FileSizePipe } from '../../shared/pipes/file-size.pipe';
import { EmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component';

const SHOWN = 6;

/** Header popover: what is processing in every tool, and the video engine download. */
@Component({
  selector: 'app-activity-panel',
  imports: [RouterLink, TranslocoPipe, ProgressBar, FileSizePipe, EmptyStateComponent],
  template: `
    <div class="flex flex-col gap-3">
      <h2 class="m-0 text-base font-semibold">{{ 'header.activity' | transloco }}</h2>

      @if (engine.state() === 'loading') {
        <div class="activity-item">
          <p class="m-0 text-sm font-medium">{{ 'activity.engineLoading' | transloco }}</p>
          <p-progressbar
            [value]="enginePercent()"
            [showValue]="false"
            [ariaLabel]="'activity.engineLoading' | transloco"
            styleClass="activity-bar"
          />
          <p class="m-0 text-xs text-app-muted">
            {{ engine.loadedBytes() | fileSize }} / {{ engine.totalBytes() | fileSize }}
          </p>
        </div>
      }

      @for (entry of shown(); track entry.job.id) {
        <a class="activity-item is-link" [routerLink]="entry.route" (click)="navigated.emit()">
          <span class="flex items-baseline justify-between gap-2">
            <span class="min-w-0 truncate text-sm font-medium">{{ entry.job.file.name }}</span>
            <span class="shrink-0 text-xs text-app-muted">{{ entry.tool | transloco }}</span>
          </span>
          @if (entry.job.status === 'processing') {
            <p-progressbar
              [value]="entry.percent"
              [mode]="entry.job.kind === 'image' ? 'indeterminate' : 'determinate'"
              [showValue]="false"
              [ariaLabel]="entry.job.file.name"
              styleClass="activity-bar"
            />
          } @else {
            <span class="text-xs text-app-muted">{{ 'job.status.queued' | transloco }}</span>
          }
        </a>
      } @empty {
        @if (engine.state() !== 'loading') {
          <app-empty-state
            icon="pi pi-check-circle"
            [compact]="true"
            [title]="'activity.emptyTitle' | transloco"
            [description]="'activity.emptyText' | transloco"
          />
        }
      }

      @if (hidden() > 0) {
        <p class="m-0 text-xs text-app-muted">
          {{ 'activity.more' | transloco: { count: hidden() } }}
        </p>
      }
    </div>
  `,
  styles: `
    .activity-item {
      display: flex;
      flex-direction: column;
      gap: 0.375rem;
      padding: 0.5rem;
      border-radius: var(--radius-control);
      color: var(--color-text);
      text-decoration: none;
    }
    .activity-item.is-link:hover {
      background: var(--color-bg);
    }
    :host ::ng-deep .activity-bar {
      height: 0.375rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ActivityPanelComponent {
  readonly navigated = output<void>();

  protected readonly engine = inject(VideoEngineService);
  private readonly activity = inject(ActivityService);

  protected readonly enginePercent = computed(() => Math.round(this.engine.loadProgress() * 100));
  protected readonly shown = computed(() =>
    this.activity
      .active()
      .slice(0, SHOWN)
      .map(({ job, queue }) => ({
        job,
        route: queue.config.route,
        tool: toolById(queue.config.id)?.label ?? queue.config.label,
        percent: Math.round(job.progress * 100),
      })),
  );
  protected readonly hidden = computed(() => Math.max(0, this.activity.count() - SHOWN));
}
