import { Injectable, inject } from '@angular/core';
import { ImageJobsService } from '../../media/image/image-jobs.service';
import { DEFAULT_IMAGE_CONVERT, ImageConvertSettings } from '../../media/image/image-presets';
import { ToolQueueFactory } from '../../media/services/tool-queue.factory';
import { persistedSignal } from '../../media/utils/persisted-signal';

@Injectable({ providedIn: 'root' })
export class ImageConverterStore {
  private readonly jobs = inject(ImageJobsService);

  readonly settings = persistedSignal<ImageConvertSettings>(
    'compressify.tool.image-convert',
    DEFAULT_IMAGE_CONVERT,
  );

  readonly queue = inject(ToolQueueFactory).create({
    id: 'image-convert',
    label: 'menu.imageConverter',
    route: '/image/convert',
    accepts: ['image'],
    optionsKey: () => JSON.stringify(this.settings()),
    process: (job, context) => this.jobs.convert(job, this.settings(), context),
  });

  update(patch: Partial<ImageConvertSettings>): void {
    this.settings.update((settings) => ({ ...settings, ...patch }));
  }

  reset(): void {
    this.settings.set(DEFAULT_IMAGE_CONVERT);
  }
}
