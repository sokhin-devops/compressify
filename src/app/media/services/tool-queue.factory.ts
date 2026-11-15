import { Injectable, inject } from '@angular/core';
import { ToolId } from '../../core/config/tools.config';
import { ImageEngineService } from '../image/image-engine.service';
import { JobProcessor, MediaJob, MediaKind, ProcessedOutput } from '../models/media-job.model';
import { JobQueue } from '../queue/job-queue';
import { probeVideo } from '../video/video-probe';
import { ActivityService } from './activity.service';
import { HistoryService } from './history.service';
import { PreferencesService } from './preferences.service';

/**
 * Size limits. Images are decoded to raw pixels (a 200 MB file is far beyond any
 * camera); FFmpeg.wasm is a 32-bit program and cannot address more than 2 GB.
 */
export const MAX_BYTES: Record<MediaKind, number> = {
  image: 200 * 1000 * 1000,
  video: 2 * 1024 * 1024 * 1024 - 1,
};

/** Above this, a video gets a "this will take a while" hint. */
export const LARGE_VIDEO_BYTES = 500 * 1000 * 1000;

export interface ToolQueueOptions {
  id: ToolId;
  label: string;
  route: string;
  accepts: readonly MediaKind[];
  optionsKey: () => string;
  process: JobProcessor;
  /** Overrides the auto-start preferences (the batch page always starts manually). */
  autoStart?: boolean;
}

/**
 * Creates a tool's JobQueue wired to the app: concurrency and auto-start from
 * Preferences, thumbnails and video probing on add, dashboard history on
 * success, and the header activity indicator.
 */
@Injectable({ providedIn: 'root' })
export class ToolQueueFactory {
  private readonly preferences = inject(PreferencesService);
  private readonly history = inject(HistoryService);
  private readonly activity = inject(ActivityService);
  private readonly images = inject(ImageEngineService);

  create(options: ToolQueueOptions): JobQueue {
    const queue = new JobQueue({
      ...options,
      maxBytes: MAX_BYTES,
      concurrency: () => ({ image: this.preferences.imageConcurrency(), video: 1 }),
      autoStart: (kinds) =>
        options.autoStart ??
        [...kinds].every((kind) =>
          kind === 'image'
            ? this.preferences.state().autoStartImages
            : this.preferences.state().autoStartVideos,
        ),
      prepare: (job, target) => this.prepare(job, target),
      onDone: (job) => this.history.record(job, options.id),
    });
    this.activity.register(queue);
    return queue;
  }

  /**
   * Returns the original file instead of `output` when the output is not
   * smaller, if the setting allows it and the original is an equivalent
   * result (same format and size).
   */
  keepSmaller(file: File, output: ProcessedOutput, equivalent: boolean): ProcessedOutput {
    if (
      equivalent &&
      this.preferences.state().keepOriginalIfLarger &&
      output.blob.size >= file.size
    ) {
      return { ...output, blob: file, keptOriginal: true };
    }
    return output;
  }

  get fileSuffix(): string {
    return this.preferences.state().fileSuffix;
  }

  private prepare(job: MediaJob, queue: JobQueue): void {
    if (job.kind === 'image') {
      this.images
        .thumbnail(job.file)
        .then((image) => {
          queue.setThumbnail(job.id, image.blob);
          queue.mergeInfo(job.id, { width: image.sourceWidth, height: image.sourceHeight });
        })
        .catch(() => undefined); // Undecodable files get an icon; processing reports the error.
    } else {
      void probeVideo(job.file).then((probe) => {
        queue.mergeInfo(job.id, probe.info);
        if (probe.poster) queue.setThumbnail(job.id, probe.poster);
      });
    }
  }
}
