import { Injectable, computed, inject } from '@angular/core';
import { ImageJobsService } from '../../media/image/image-jobs.service';
import { DEFAULT_IMAGE_COMPRESS } from '../../media/image/image-presets';
import { ImageFormatChoice } from '../../media/models/image-options.model';
import { JobContext, MediaJob, ProcessedOutput } from '../../media/models/media-job.model';
import { QualityPreset } from '../../media/models/preset.model';
import { ToolQueueFactory } from '../../media/services/tool-queue.factory';
import { persistedSignal } from '../../media/utils/persisted-signal';
import { VideoJobsService } from '../../media/video/video-jobs.service';
import { DEFAULT_VIDEO_COMPRESS } from '../../media/video/video-presets';

export type BatchPreset = Exclude<QualityPreset, 'custom'>;

export interface BatchSettings {
  imagePreset: BatchPreset;
  imageFormat: ImageFormatChoice;
  videoPreset: BatchPreset;
}

export const DEFAULT_BATCH: BatchSettings = {
  imagePreset: 'balanced',
  imageFormat: 'original',
  videoPreset: 'balanced',
};

/**
 * Batch: images and videos in one queue, each kind with its own preset.
 * Images run in parallel on the worker pool, videos one at a time in FFmpeg.
 * The queue starts on demand, so a large selection can be reviewed first.
 */
@Injectable({ providedIn: 'root' })
export class BatchStore {
  private readonly images = inject(ImageJobsService);
  private readonly videos = inject(VideoJobsService);

  readonly settings = persistedSignal<BatchSettings>('compressify.tool.batch', DEFAULT_BATCH);

  readonly queue = inject(ToolQueueFactory).create({
    id: 'batch',
    label: 'menu.batch',
    route: '/batch',
    accepts: ['image', 'video'],
    autoStart: false,
    optionsKey: () => JSON.stringify(this.settings()),
    process: (job, context) => this.process(job, context),
  });

  readonly counts = computed(() => {
    const jobs = this.queue.jobs();
    const images = jobs.filter((job) => job.kind === 'image').length;
    return { images, videos: jobs.length - images };
  });

  update(patch: Partial<BatchSettings>): void {
    this.settings.update((settings) => ({ ...settings, ...patch }));
  }

  reset(): void {
    this.settings.set(DEFAULT_BATCH);
  }

  private process(job: MediaJob, context: JobContext): Promise<ProcessedOutput> {
    const settings = this.settings();
    return job.kind === 'image'
      ? this.images.compress(
          job,
          { ...DEFAULT_IMAGE_COMPRESS, preset: settings.imagePreset, format: settings.imageFormat },
          context,
        )
      : this.videos.compress(
          job,
          { ...DEFAULT_VIDEO_COMPRESS, preset: settings.videoPreset },
          context,
        );
  }
}
