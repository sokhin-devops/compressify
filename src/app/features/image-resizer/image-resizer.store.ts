import { Injectable, inject } from '@angular/core';
import { ImageJobsService } from '../../media/image/image-jobs.service';
import { DEFAULT_IMAGE_RESIZE, ImageResizeSettings } from '../../media/image/image-presets';
import { ToolQueueFactory } from '../../media/services/tool-queue.factory';
import { persistedSignal } from '../../media/utils/persisted-signal';

@Injectable({ providedIn: 'root' })
export class ImageResizerStore {
  private readonly jobs = inject(ImageJobsService);

  readonly settings = persistedSignal<ImageResizeSettings>(
    'compressify.tool.image-resize',
    DEFAULT_IMAGE_RESIZE,
  );

  readonly queue = inject(ToolQueueFactory).create({
    id: 'image-resize',
    label: 'menu.imageResizer',
    route: '/image/resize',
    accepts: ['image'],
    optionsKey: () => JSON.stringify(this.settings()),
    process: (job, context) => this.jobs.resize(job, this.settings(), context),
  });

  update(patch: Partial<ImageResizeSettings>): void {
    this.settings.update((settings) => ({ ...settings, ...patch }));
  }

  reset(): void {
    this.settings.set(DEFAULT_IMAGE_RESIZE);
  }
}
