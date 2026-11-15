export type MediaKind = 'image' | 'video';

export type JobStatus = 'queued' | 'processing' | 'done' | 'error' | 'cancelled';

/** Facts about the input, filled in when known (thumbnail or probe). */
export interface MediaInfo {
  width?: number;
  height?: number;
  /** Seconds (video). */
  duration?: number;
}

export interface JobResult {
  blob: Blob;
  /** Object URL of `blob`; revoked by the queue when the result is discarded. */
  url: string;
  fileName: string;
  size: number;
  width?: number;
  height?: number;
  /** The output was larger than the input, so the original file is returned instead. */
  keptOriginal: boolean;
  elapsedMs: number;
}

export interface MediaJob {
  id: string;
  file: File;
  kind: MediaKind;
  status: JobStatus;
  /** 0..1 */
  progress: number;
  /** Translation key describing the current step, e.g. 'job.stage.loadingEngine'. */
  stage?: string;
  /** Object URL of the input file (for previews). Revoked when the job is removed. */
  sourceUrl: string;
  /** Small preview (images). Revoked when the job is removed. */
  thumbUrl?: string;
  info: MediaInfo;
  result?: JobResult;
  /** Translation key of the failure. */
  error?: string;
  errorParams?: Record<string, unknown>;
  /** Technical detail (FFmpeg log tail, exception text) shown on request. */
  errorDetail?: string;
  /** Options signature the current result was produced with. */
  optionsKey?: string;
}

/** What a processor returns; the queue adds the URL and timing. */
export interface ProcessedOutput {
  blob: Blob;
  fileName: string;
  width?: number;
  height?: number;
  keptOriginal?: boolean;
}

export interface JobContext {
  signal: AbortSignal;
  /** Reports progress (0..1) and optionally the current stage (translation key). */
  progress(value: number, stage?: string): void;
  /** Adds facts about the input discovered while processing. */
  info(info: MediaInfo): void;
  /** The latest facts about the input (probing may finish after the job started). */
  currentInfo(): MediaInfo;
}

export type JobProcessor = (job: MediaJob, context: JobContext) => Promise<ProcessedOutput>;

export function mediaKindOf(file: File): MediaKind | null {
  if (file.type.startsWith('image/')) {
    return 'image';
  }
  if (file.type.startsWith('video/')) {
    return 'video';
  }
  // Some systems report no MIME type for common containers.
  return /\.(mkv|mov|avi|wmv|flv|m4v|3gp|ts|mts|m2ts|ogv)$/i.test(file.name) ? 'video' : null;
}

export class JobError extends Error {
  /** `message` is a translation key; `params` fill it in. */
  constructor(
    message: string,
    readonly params?: Record<string, unknown>,
    readonly detail?: string,
  ) {
    super(message);
    this.name = 'JobError';
  }
}

export function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === 'AbortError') ||
    (error instanceof Error && error.name === 'AbortError')
  );
}

export function abortError(): DOMException {
  return new DOMException('Cancelled', 'AbortError');
}
