import { Injectable, inject } from '@angular/core';
import { VideoConvertOptions } from '../../media/models/video-options.model';
import { ToolQueueFactory } from '../../media/services/tool-queue.factory';
import { persistedSignal } from '../../media/utils/persisted-signal';
import { VideoJobsService } from '../../media/video/video-jobs.service';

export const DEFAULT_VIDEO_CONVERT: VideoConvertOptions = {
  target: 'mp4',
  quality: 'balanced',
  resolution: 'original',
  streamCopy: false,
  gifFps: 12,
  gifWidth: 480,
};

@Injectable({ providedIn: 'root' })
export class VideoConverterStore {
  private readonly jobs = inject(VideoJobsService);

  readonly settings = persistedSignal<VideoConvertOptions>(
    'compressify.tool.video-convert',
    DEFAULT_VIDEO_CONVERT,
  );

  readonly queue = inject(ToolQueueFactory).create({
    id: 'video-convert',
    label: 'menu.videoConverter',
    route: '/video/convert',
    accepts: ['video'],
    optionsKey: () => JSON.stringify(this.settings()),
    process: (job, context) => this.jobs.convert(job, this.settings(), context),
  });

  update(patch: Partial<VideoConvertOptions>): void {
    this.settings.update((settings) => ({ ...settings, ...patch }));
  }

  reset(): void {
    this.settings.set(DEFAULT_VIDEO_CONVERT);
  }
}
