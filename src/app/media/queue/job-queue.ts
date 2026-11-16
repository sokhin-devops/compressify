import { Signal, computed, signal } from '@angular/core';
import {
  JobContext,
  JobError,
  JobProcessor,
  JobResult,
  JobStatus,
  MediaInfo,
  MediaJob,
  MediaKind,
  isAbortError,
  mediaKindOf,
} from '../models/media-job.model';
import { JobSummary, summarizeJobs } from './job-summary';

export interface JobQueueConfig {
  /** Tool id, e.g. 'image-compress'. */
  id: string;
  /** Translation key of the tool name. */
  label: string;
  route: string;
  accepts: readonly MediaKind[];
  /** Larger files are refused (browser memory limits). */
  maxBytes?: Partial<Record<MediaKind, number>>;
  /** Maximum parallel jobs per kind. */
  concurrency: () => Partial<Record<MediaKind, number>>;
  /** Signature of the current options; stored on each result to detect outdated ones. */
  optionsKey: () => string;
  process: JobProcessor;
  /** Start processing as soon as files of these kinds are added. */
  autoStart: (kinds: ReadonlySet<MediaKind>) => boolean;
  /** Called once per added or restored job (thumbnails, probing). */
  prepare?: (job: MediaJob, queue: JobQueue) => void;
}

/** A job kept across a page reload: object URLs and progress are recreated. */
export interface SavedJob {
  id: string;
  file: File;
  kind: MediaKind;
  /** Work that was processing is saved as queued: it starts over. */
  status: Exclude<JobStatus, 'processing'>;
  info: MediaInfo;
  result?: Omit<JobResult, 'url'>;
  error?: string;
  errorParams?: Record<string, unknown>;
  errorDetail?: string;
  optionsKey?: string;
}

export interface AddResult {
  added: MediaJob[];
  /** Not a supported type for this tool. */
  rejected: File[];
  /** Over the size limit for its kind. */
  tooLarge: File[];
}

/** Progress updates smaller than this are skipped to limit re-renders. */
const PROGRESS_STEP = 0.005;

let jobCounter = 0;

/** Unique across page reloads, so new jobs never clash with restored ones. */
function nextJobId(): string {
  return `job-${Date.now().toString(36)}-${++jobCounter}`;
}

function revokeResult(job: MediaJob): void {
  if (job.result) URL.revokeObjectURL(job.result.url);
}

function revokeAll(job: MediaJob): void {
  URL.revokeObjectURL(job.sourceUrl);
  if (job.thumbUrl) URL.revokeObjectURL(job.thumbUrl);
  revokeResult(job);
}

/**
 * Signal-based job list and scheduler for one tool. Jobs run with a
 * concurrency limit per media kind, and every object URL the queue creates is
 * revoked when the job or its result is discarded.
 */
export class JobQueue {
  private readonly jobsState = signal<readonly MediaJob[]>([]);
  private readonly runningState = signal(false);
  private readonly controllers = new Map<string, AbortController>();

  readonly jobs: Signal<readonly MediaJob[]> = this.jobsState.asReadonly();
  /** True while the queue picks up queued jobs. */
  readonly running: Signal<boolean> = this.runningState.asReadonly();
  readonly summary: Signal<JobSummary> = computed(() => summarizeJobs(this.jobsState()));
  /** Finished jobs whose result was made with options that have changed since. */
  readonly outdatedCount = computed(() => {
    const key = this.config.optionsKey();
    return this.jobsState().filter((job) => job.status === 'done' && job.optionsKey !== key).length;
  });

  constructor(readonly config: JobQueueConfig) {}

  find(id: string): MediaJob | undefined {
    return this.jobsState().find((job) => job.id === id);
  }

  add(files: readonly File[]): AddResult {
    const added: MediaJob[] = [];
    const rejected: File[] = [];
    const tooLarge: File[] = [];
    for (const file of files) {
      const kind = mediaKindOf(file);
      if (!kind || !this.config.accepts.includes(kind)) {
        rejected.push(file);
        continue;
      }
      const limit = this.config.maxBytes?.[kind];
      if (limit !== undefined && file.size > limit) {
        tooLarge.push(file);
        continue;
      }
      added.push({
        id: nextJobId(),
        file,
        kind,
        status: 'queued',
        progress: 0,
        sourceUrl: URL.createObjectURL(file),
        info: {},
      });
    }
    if (added.length > 0) {
      this.jobsState.update((jobs) => [...jobs, ...added]);
      for (const job of added) this.config.prepare?.(job, this);
      if (this.running() || this.config.autoStart(new Set(added.map((job) => job.kind)))) {
        this.start();
      }
    }
    return { added, rejected, tooLarge };
  }

  /**
   * Puts jobs saved before a page reload back at the top of the list, with new
   * object URLs. They do not start by themselves.
   */
  restore(saved: readonly SavedJob[]): MediaJob[] {
    const restored = saved
      .filter((job) => !this.find(job.id))
      .map(({ result, ...job }): MediaJob => ({
        ...job,
        progress: job.status === 'done' ? 1 : 0,
        sourceUrl: URL.createObjectURL(job.file),
        result: result && { ...result, url: URL.createObjectURL(result.blob) },
      }));
    if (restored.length > 0) {
      this.jobsState.update((jobs) => [...restored, ...jobs]);
      for (const job of restored) this.config.prepare?.(job, this);
    }
    return restored;
  }

  start(): void {
    this.runningState.set(true);
    this.pump();
  }

  /** Running jobs finish; queued jobs wait until `start()`. */
  pause(): void {
    this.runningState.set(false);
  }

  cancel(id: string): void {
    const controller = this.controllers.get(id);
    if (controller) {
      controller.abort();
    } else if (this.find(id)?.status === 'queued') {
      this.patch(id, { status: 'cancelled' });
    }
  }

  cancelAll(): void {
    this.runningState.set(false);
    for (const controller of this.controllers.values()) controller.abort();
    this.jobsState.update((jobs) =>
      jobs.map((job) => (job.status === 'queued' ? { ...job, status: 'cancelled' } : job)),
    );
  }

  /** Queues a failed or cancelled job again. */
  retry(id: string): void {
    const job = this.find(id);
    if (job && (job.status === 'error' || job.status === 'cancelled')) {
      this.patch(id, {
        status: 'queued',
        progress: 0,
        error: undefined,
        errorDetail: undefined,
        stage: undefined,
      });
      this.start();
    }
  }

  /**
   * Processes jobs again with the current options. By default: results made
   * with older options, plus failed and cancelled jobs.
   */
  reprocess(filter: (job: MediaJob) => boolean = (job) => this.isStale(job)): void {
    let changed = false;
    this.jobsState.update((jobs) =>
      jobs.map((job) => {
        if (job.status === 'processing' || job.status === 'queued' || !filter(job)) return job;
        changed = true;
        revokeResult(job);
        return {
          ...job,
          status: 'queued',
          progress: 0,
          result: undefined,
          error: undefined,
          stage: undefined,
          optionsKey: undefined,
        };
      }),
    );
    if (changed) this.start();
  }

  remove(id: string): void {
    const job = this.find(id);
    if (!job) return;
    this.controllers.get(id)?.abort();
    revokeAll(job);
    this.jobsState.update((jobs) => jobs.filter((j) => j.id !== id));
  }

  /** Removes jobs matching `filter` (all by default). */
  clear(filter: (job: MediaJob) => boolean = () => true): void {
    const removing = this.jobsState().filter(filter);
    for (const job of removing) {
      this.controllers.get(job.id)?.abort();
      revokeAll(job);
    }
    const ids = new Set(removing.map((job) => job.id));
    this.jobsState.update((jobs) => jobs.filter((job) => !ids.has(job.id)));
    if (this.jobsState().length === 0) this.runningState.set(false);
  }

  /** Attaches a thumbnail; ignored (and the blob dropped) if the job is gone. */
  setThumbnail(id: string, blob: Blob): void {
    const job = this.find(id);
    if (!job) return;
    if (job.thumbUrl) URL.revokeObjectURL(job.thumbUrl);
    this.patch(id, { thumbUrl: URL.createObjectURL(blob) });
  }

  mergeInfo(id: string, info: MediaInfo): void {
    const job = this.find(id);
    if (job) this.patch(id, { info: { ...job.info, ...info } });
  }

  isStale(job: MediaJob): boolean {
    return (
      job.status === 'error' ||
      job.status === 'cancelled' ||
      (job.status === 'done' && job.optionsKey !== this.config.optionsKey())
    );
  }

  private patch(id: string, patch: Partial<MediaJob>): MediaJob | undefined {
    let updated: MediaJob | undefined;
    this.jobsState.update((jobs) =>
      jobs.map((job) => {
        if (job.id !== id) return job;
        updated = { ...job, ...patch };
        return updated;
      }),
    );
    return updated;
  }

  private pump(): void {
    if (!this.running()) return;
    const limits = this.config.concurrency();
    const active: Partial<Record<MediaKind, number>> = {};
    for (const job of this.jobsState()) {
      if (job.status === 'processing') active[job.kind] = (active[job.kind] ?? 0) + 1;
    }
    for (const job of this.jobsState()) {
      if (job.status !== 'queued') continue;
      const limit = Math.max(1, limits[job.kind] ?? 1);
      if ((active[job.kind] ?? 0) >= limit) continue;
      active[job.kind] = (active[job.kind] ?? 0) + 1;
      void this.runJob(job.id);
    }
    const summary = summarizeJobs(this.jobsState());
    if (summary.queued === 0 && summary.processing === 0) {
      this.runningState.set(false);
    }
  }

  private async runJob(id: string): Promise<void> {
    const controller = new AbortController();
    this.controllers.set(id, controller);
    const job = this.patch(id, {
      status: 'processing',
      progress: 0,
      stage: undefined,
      error: undefined,
    });
    if (!job) return;
    const optionsKey = this.config.optionsKey();
    const started = performance.now();

    const context: JobContext = {
      signal: controller.signal,
      progress: (value, stage) => {
        const current = this.find(id);
        if (!current || controller.signal.aborted || current.status !== 'processing') return;
        const progress = Math.min(1, Math.max(0, value));
        if (stage === current.stage && Math.abs(progress - current.progress) < PROGRESS_STEP)
          return;
        this.patch(id, { progress, stage: stage ?? current.stage });
      },
      info: (info) => this.mergeInfo(id, info),
      currentInfo: () => this.find(id)?.info ?? job.info,
    };

    try {
      const output = await this.config.process(job, context);
      controller.signal.throwIfAborted();
      if (!this.find(id)) return;
      const result: JobResult = {
        blob: output.blob,
        url: URL.createObjectURL(output.blob),
        fileName: output.fileName,
        size: output.blob.size,
        width: output.width,
        height: output.height,
        keptOriginal: output.keptOriginal === true,
        elapsedMs: performance.now() - started,
      };
      this.patch(id, {
        status: 'done',
        progress: 1,
        stage: undefined,
        result,
        optionsKey,
      });
    } catch (error) {
      if (!this.find(id)) return;
      if (controller.signal.aborted || isAbortError(error)) {
        this.patch(id, { status: 'cancelled', progress: 0, stage: undefined });
      } else {
        this.patch(id, {
          status: 'error',
          stage: undefined,
          error: error instanceof JobError ? error.message : 'job.error.unknown',
          errorParams: error instanceof JobError ? error.params : undefined,
          errorDetail: error instanceof JobError ? error.detail : String(error),
        });
      }
    } finally {
      this.controllers.delete(id);
      this.pump();
    }
  }
}
