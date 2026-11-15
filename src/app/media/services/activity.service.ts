import { Injectable, computed, signal } from '@angular/core';
import { MediaJob } from '../models/media-job.model';
import { JobQueue } from '../queue/job-queue';

export interface ActiveJob {
  job: MediaJob;
  queue: JobQueue;
}

/** Live view of every tool's queue, for the header activity indicator. */
@Injectable({ providedIn: 'root' })
export class ActivityService {
  private readonly queues = signal<readonly JobQueue[]>([]);

  /** Jobs that are processing, then jobs waiting in a started queue. */
  readonly active = computed<ActiveJob[]>(() => {
    const processing: ActiveJob[] = [];
    const waiting: ActiveJob[] = [];
    for (const queue of this.queues()) {
      for (const job of queue.jobs()) {
        if (job.status === 'processing') processing.push({ job, queue });
        else if (job.status === 'queued' && queue.running()) waiting.push({ job, queue });
      }
    }
    return [...processing, ...waiting];
  });

  readonly count = computed(() => this.active().length);
  readonly processing = computed(
    () => this.active().filter((a) => a.job.status === 'processing').length,
  );

  register(queue: JobQueue): void {
    if (!this.queues().includes(queue)) {
      this.queues.update((queues) => [...queues, queue]);
    }
  }
}
