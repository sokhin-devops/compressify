import { Injectable, inject } from '@angular/core';
import { ImageJobsService } from '../../media/image/image-jobs.service';
import { DEFAULT_IMAGE_COMPRESS, ImageCompressSettings } from '../../media/image/image-presets';
import { ToolQueueFactory } from '../../media/services/tool-queue.factory';
import { persistedSignal } from '../../media/utils/persisted-signal';

/** Image compressor state: saved settings and the job queue (kept while navigating). */
@Injectable({ providedIn: 'root' })
export class ImageCompressorStore {
  private readonly jobs = inject(ImageJobsService);

  readonly settings = persistedSignal<ImageCompressSettings>(
    'compressify.tool.image-compress',
    DEFAULT_IMAGE_COMPRESS,
  );

  readonly queue = inject(ToolQueueFactory).create({
    id: 'image-compress',
    label: 'menu.imageCompressor',
    route: '/image/compress',
    accepts: ['image'],
    optionsKey: () => JSON.stringify(this.settings()),
    process: (job, context) => this.jobs.compress(job, this.settings(), context),
  });

  update(patch: Partial<ImageCompressSettings>): void {
    this.settings.update((settings) => ({ ...settings, ...patch }));
  }

  reset(): void {
    this.settings.set(DEFAULT_IMAGE_COMPRESS);
  }
}
