import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { MessageService } from 'primeng/api';
import { Button } from 'primeng/button';
import { Tooltip } from 'primeng/tooltip';
import { LanguageService } from '../../../core/services/language.service';
import { MediaJob } from '../../../media/models/media-job.model';
import { JobQueue } from '../../../media/queue/job-queue';
import { DownloadService } from '../../../media/services/download.service';
import { PreferencesService } from '../../../media/services/preferences.service';
import { LARGE_VIDEO_BYTES } from '../../../media/services/tool-queue.factory';
import { ZipTooLargeError } from '../../../media/utils/zip';
import { ConfirmDeleteService } from '../confirm-delete/confirm-delete.service';
import { FileDropzoneComponent } from '../file-dropzone/file-dropzone.component';
import { JobListComponent } from '../job-list/job-list.component';
import { PageToolbarComponent } from '../page-toolbar/page-toolbar.component';
import { PreviewDialogComponent } from '../preview-dialog/preview-dialog.component';
import { SavingsSummaryComponent } from '../savings-summary/savings-summary.component';

/**
 * The body shared by every tool page: settings column (projected into
 * [settings]), dropzone, toolbar, totals, job list and preview. Pages only
 * provide their settings form and the tool's queue.
 */
@Component({
  selector: 'app-media-workspace',
  imports: [
    TranslocoPipe,
    Button,
    Tooltip,
    FileDropzoneComponent,
    JobListComponent,
    PageToolbarComponent,
    PreviewDialogComponent,
    SavingsSummaryComponent,
  ],
  templateUrl: './media-workspace.component.html',
  styleUrl: './media-workspace.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MediaWorkspaceComponent {
  readonly queue = input.required<JobQueue>();
  /** File picker filter, e.g. 'image/*'. */
  readonly accept = input.required<string>();
  /** Translation keys. */
  readonly dropTitle = input.required<string>();
  readonly dropHint = input.required<string>();
  readonly outputLabel = input('summary.output');
  readonly zipName = input('compressify.zip');
  /** Compressors show "% saved"; converters only the new size. */
  readonly showSavings = input(true);

  private readonly messages = inject(MessageService);
  private readonly language = inject(LanguageService);
  private readonly downloads = inject(DownloadService);
  private readonly confirm = inject(ConfirmDeleteService);
  private readonly preferences = inject(PreferencesService);

  protected readonly previewJob = signal<MediaJob | null>(null);
  protected readonly zipping = signal(false);

  protected readonly jobs = computed(() => this.queue().jobs());
  protected readonly summary = computed(() => this.queue().summary());
  protected readonly running = computed(() => this.queue().running());
  protected readonly optionsKey = computed(() => this.queue().config.optionsKey());
  protected readonly hasJobs = computed(() => this.jobs().length > 0);
  /** Results with old settings, plus failed and cancelled jobs. */
  protected readonly staleCount = computed(() => {
    const s = this.summary();
    return this.queue().outdatedCount() + s.failed + s.cancelled;
  });

  protected onFiles(files: File[]): void {
    const { added, rejected, tooLarge } = this.queue().add(files);
    const t = (key: string, params?: Record<string, unknown>) => this.language.t(key, params);
    if (rejected.length > 0) {
      this.messages.add({
        severity: 'warn',
        summary: t('workspace.skippedTitle'),
        detail: t('workspace.skippedType', { count: rejected.length, names: this.names(rejected) }),
      });
    }
    if (tooLarge.length > 0) {
      this.messages.add({
        severity: 'warn',
        summary: t('workspace.skippedTitle'),
        detail: t('workspace.skippedSize', { count: tooLarge.length, names: this.names(tooLarge) }),
      });
    }
    if (added.some((job) => job.kind === 'video' && job.file.size > LARGE_VIDEO_BYTES)) {
      this.messages.add({
        severity: 'info',
        summary: t('workspace.largeVideoTitle'),
        detail: t('workspace.largeVideo'),
        life: 8000,
      });
    }
  }

  protected start(): void {
    this.queue().start();
  }

  protected pause(): void {
    this.queue().pause();
  }

  protected cancelAll(): void {
    this.queue().cancelAll();
  }

  protected reprocess(): void {
    this.queue().reprocess();
  }

  protected download(job: MediaJob): void {
    this.downloads.saveResult(job);
  }

  protected async downloadAll(): Promise<void> {
    if (this.zipping()) return;
    this.zipping.set(true);
    try {
      const count = await this.downloads.saveAll(this.jobs(), this.zipName());
      if (count > 1) {
        this.messages.add({
          severity: 'success',
          summary: this.language.t('workspace.zipReady'),
          detail: this.language.t('workspace.zipReadyText', { count }),
        });
      }
    } catch (error) {
      this.messages.add({
        severity: 'error',
        summary: this.language.t('workspace.zipFailed'),
        detail: this.language.t(
          error instanceof ZipTooLargeError ? 'workspace.zipTooLarge' : 'workspace.zipError',
        ),
      });
    } finally {
      this.zipping.set(false);
    }
  }

  protected async clearAll(): Promise<void> {
    const hasResults = this.summary().done > 0 || this.summary().processing > 0;
    if (hasResults && this.preferences.state().confirmClear) {
      const confirmed = await this.confirm.ask({
        header: 'workspace.clearHeader',
        message: 'workspace.clearMessage',
        acceptLabel: 'workspace.clear',
        icon: 'pi pi-trash',
        params: { count: this.jobs().length },
      });
      if (!confirmed) return;
    }
    this.previewJob.set(null);
    this.queue().clear();
  }

  protected remove(job: MediaJob): void {
    if (this.previewJob()?.id === job.id) this.previewJob.set(null);
    this.queue().remove(job.id);
  }

  private names(files: File[]): string {
    const shown = files.slice(0, 3).map((file) => file.name);
    return files.length > 3 ? `${shown.join(', ')}…` : shown.join(', ');
  }
}
