import { MediaJob } from '../models/media-job.model';

export interface JobSummary {
  total: number;
  queued: number;
  processing: number;
  done: number;
  failed: number;
  cancelled: number;
  /** Total size of every input. */
  inputBytes: number;
  /** Inputs of finished jobs, and their outputs. */
  doneInputBytes: number;
  doneOutputBytes: number;
  savedBytes: number;
  /** Share saved over finished jobs, 0..1 (negative when outputs grew). */
  savedRatio: number;
  /** Overall progress of the jobs that are not cancelled, 0..1. */
  progress: number;
}

export function summarizeJobs(jobs: readonly MediaJob[]): JobSummary {
  const summary: JobSummary = {
    total: jobs.length,
    queued: 0,
    processing: 0,
    done: 0,
    failed: 0,
    cancelled: 0,
    inputBytes: 0,
    doneInputBytes: 0,
    doneOutputBytes: 0,
    savedBytes: 0,
    savedRatio: 0,
    progress: 0,
  };
  let progressSum = 0;
  for (const job of jobs) {
    summary.inputBytes += job.file.size;
    switch (job.status) {
      case 'queued':
        summary.queued++;
        break;
      case 'processing':
        summary.processing++;
        progressSum += job.progress;
        break;
      case 'done':
        summary.done++;
        progressSum += 1;
        summary.doneInputBytes += job.file.size;
        summary.doneOutputBytes += job.result?.size ?? 0;
        break;
      case 'error':
        summary.failed++;
        progressSum += 1;
        break;
      case 'cancelled':
        summary.cancelled++;
        break;
    }
  }
  summary.savedBytes = summary.doneInputBytes - summary.doneOutputBytes;
  summary.savedRatio = summary.doneInputBytes > 0 ? summary.savedBytes / summary.doneInputBytes : 0;
  const counted = summary.total - summary.cancelled;
  summary.progress = counted > 0 ? progressSum / counted : 0;
  return summary;
}
