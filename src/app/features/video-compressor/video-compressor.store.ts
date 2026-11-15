import { Injectable, inject } from '@angular/core';
import { ToolQueueFactory } from '../../media/services/tool-queue.factory';
import { persistedSignal } from '../../media/utils/persisted-signal';
import { VideoJobsService } from '../../media/video/video-jobs.service';
import { DEFAULT_VIDEO_COMPRESS, VideoCompressSettings } from '../../media/video/video-presets';

@Injectable({ providedIn: 'root' })
export class VideoCompressorStore {
  private readonly jobs = inject(VideoJobsService);

  readonly settings = persistedSignal<VideoCompressSettings>(
    'compressify.tool.video-compress',
    DEFAULT_VIDEO_COMPRESS,
  );

  readonly queue = inject(ToolQueueFactory).create({
    id: 'video-compress',
    label: 'menu.videoCompressor',
    route: '/video/compress',
    accepts: ['video'],
    optionsKey: () => JSON.stringify(this.settings()),
    process: (job, context) => this.jobs.compress(job, this.settings(), context),
  });

  update(patch: Partial<VideoCompressSettings>): void {
    this.settings.update((settings) => ({ ...settings, ...patch }));
  }

  reset(): void {
    this.settings.set(DEFAULT_VIDEO_COMPRESS);
  }
}
