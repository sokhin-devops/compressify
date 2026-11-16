import { readText, writeText } from '../../core/utils/storage.utils';
import { JobStatus, MediaJob } from '../models/media-job.model';
import { SavedJob } from '../queue/job-queue';
import { JobStorage, StoredEntry, StoredJob } from './job-storage';

/** Inputs larger than this stay in memory only: a reload does not bring them back. */
export const MAX_SAVED_BYTES = 512 * 1024 * 1024;

/** Marks a job that is not saved (too large, or the write failed). */
const SKIPPED = 'skipped';

function savedStatus(status: JobStatus): SavedJob['status'] {
  return status === 'processing' ? 'queued' : status;
}

/** Whether `job` differs from what was saved for it. Progress is never saved. */
function changed(saved: MediaJob, job: MediaJob): boolean {
  return (
    savedStatus(saved.status) !== savedStatus(job.status) ||
    saved.result !== job.result ||
    saved.optionsKey !== job.optionsKey ||
    saved.error !== job.error ||
    (saved.info !== job.info && JSON.stringify(saved.info) !== JSON.stringify(job.info))
  );
}

function toSavedJob({ job, file }: StoredEntry): SavedJob {
  const { result } = job;
  return {
    id: job.id,
    file,
    kind: job.kind,
    status: job.status,
    info: job.info ?? {},
    optionsKey: job.optionsKey,
    error: job.error,
    errorParams: job.errorParams,
    errorDetail: job.errorDetail,
    result: result && { ...result, blob: result.blob ?? file },
  };
}

/**
 * Keeps one tool's job list in this tab's session so a page reload can bring
 * it back. `sync` receives every new list and writes only what changed, one
 * write at a time. Saving starts with `start`, after the restored jobs are back
 * in the queue, so an empty list at start-up never deletes them.
 */
export class ToolSession {
  private session: string | null = null;
  private saving = false;
  /** The job object last written per id, compared by reference. */
  private readonly saved = new Map<string, MediaJob | typeof SKIPPED>();
  private readonly orders = new Map<string, number>();
  private readonly restoredIds = new Set<string>();
  private lastOrder = 0;
  private writes: Promise<void> = Promise.resolve();
  /** Whether the tool was processing when the page was left (restart it). */
  readonly wasRunning: boolean;
  private running: boolean;

  constructor(
    private readonly tool: string,
    private readonly storage: JobStorage | null,
    private readonly sessionId: Promise<string | null>,
  ) {
    this.wasRunning = readText('session', this.runningKey) === '1';
    this.running = this.wasRunning;
  }

  /** Jobs this tab saved before the reload, in list order. */
  async restore(): Promise<SavedJob[]> {
    const session = await this.sessionId;
    if (!session || !this.storage) return [];
    this.session = session;
    let entries: StoredEntry[] = [];
    try {
      entries = await this.storage.load(this.prefix(session));
    } catch {
      // Unreadable: start with an empty list.
    }
    for (const { job } of entries) {
      this.restoredIds.add(job.id);
      this.orders.set(job.id, job.order);
      this.lastOrder = Math.max(this.lastOrder, job.order);
    }
    return entries.map(toSavedJob);
  }

  /** Starts saving. `jobs` contains the restored jobs, which are already saved. */
  start(jobs: readonly MediaJob[], running: boolean): void {
    for (const id of this.restoredIds) {
      // A restored job missing from the list is deleted by the sync below.
      this.saved.set(id, jobs.find((job) => job.id === id) ?? SKIPPED);
    }
    this.saving = true;
    this.sync(jobs, running);
  }

  sync(jobs: readonly MediaJob[], running: boolean): void {
    const { session, storage } = this;
    if (!this.saving || !session || !storage) return;

    const present = new Set<string>();
    for (const job of jobs) {
      present.add(job.id);
      const saved = this.saved.get(job.id);
      if (saved === SKIPPED || (saved && !changed(saved, job))) continue;
      if (!saved && job.file.size > MAX_SAVED_BYTES) {
        this.saved.set(job.id, SKIPPED);
        continue;
      }
      if (!saved) this.orders.set(job.id, ++this.lastOrder);
      const record = this.record(this.key(session, job.id), job);
      this.write(job.id, () => (saved ? storage.put(record) : storage.add(record, job.file)));
      this.saved.set(job.id, job);
    }

    for (const id of [...this.saved.keys()]) {
      if (present.has(id)) continue;
      this.saved.delete(id);
      this.orders.delete(id);
      const key = this.key(session, id);
      this.writes = this.writes.then(() => storage.delete(key)).catch(() => undefined);
    }

    if (running !== this.running) {
      this.running = running;
      writeText('session', this.runningKey, running ? '1' : null);
    }
  }

  /** Resolves when every queued write has finished (tests). */
  flushed(): Promise<void> {
    return this.writes;
  }

  /** Queues a write. A job that cannot be saved (storage full) is dropped from storage. */
  private write(id: string, save: () => Promise<void>): void {
    this.writes = this.writes.then(async () => {
      const saved = this.saved.get(id);
      if (!saved || saved === SKIPPED) return; // Removed or failed meanwhile.
      try {
        await save();
      } catch {
        if (this.saved.has(id)) this.saved.set(id, SKIPPED);
        await this.storage?.delete(this.key(this.session ?? '', id)).catch(() => undefined);
      }
    });
  }

  private record(key: string, job: MediaJob): StoredJob {
    const status = savedStatus(job.status);
    const result = status === 'done' ? job.result : undefined;
    return {
      key,
      id: job.id,
      order: this.orders.get(job.id) ?? 0,
      kind: job.kind,
      status,
      info: job.info,
      optionsKey: job.optionsKey,
      error: job.error,
      errorParams: job.errorParams,
      errorDetail: job.errorDetail,
      result: result && {
        // A kept original is the input file itself: not stored twice.
        blob: result.blob === job.file ? undefined : result.blob,
        fileName: result.fileName,
        size: result.size,
        width: result.width,
        height: result.height,
        keptOriginal: result.keptOriginal,
        elapsedMs: result.elapsedMs,
      },
    };
  }

  private prefix(session: string): string {
    return `${session}/${this.tool}/`;
  }

  private key(session: string, id: string): string {
    return `${this.prefix(session)}${id}`;
  }

  private get runningKey(): string {
    return `compressify.running.${this.tool}`;
  }
}
