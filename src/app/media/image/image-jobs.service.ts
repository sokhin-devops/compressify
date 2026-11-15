import { Injectable, inject } from '@angular/core';
import {
  EncodedImage,
  IMAGE_FORMAT_EXTENSIONS,
  ImageEncodeOptions,
} from '../models/image-options.model';
import { JobContext, MediaJob, ProcessedOutput } from '../models/media-job.model';
import { CapabilitiesService } from '../services/capabilities.service';
import { ToolQueueFactory } from '../services/tool-queue.factory';
import { outputFileName } from '../utils/file-name';
import { ImageEngineService } from './image-engine.service';
import {
  ImageCompressSettings,
  ImageConvertSettings,
  ImageResizeSettings,
  compressEncodeOptions,
  convertEncodeOptions,
  resizeEncodeOptions,
} from './image-presets';

/** Turns a tool's settings into image engine calls and output files. */
@Injectable({ providedIn: 'root' })
export class ImageJobsService {
  private readonly engine = inject(ImageEngineService);
  private readonly capabilities = inject(CapabilitiesService);
  private readonly tools = inject(ToolQueueFactory);

  async compress(
    job: MediaJob,
    settings: ImageCompressSettings,
    context: JobContext,
  ): Promise<ProcessedOutput> {
    await this.capabilities.ready;
    const options = compressEncodeOptions(settings, job.file.type, this.capabilities.encodable());
    const image = await this.encode(job, options, context, 'job.stage.compressing');
    const output: ProcessedOutput = {
      blob: image.blob,
      fileName: outputFileName(
        job.file.name,
        IMAGE_FORMAT_EXTENSIONS[options.format],
        this.tools.fileSuffix,
      ),
      width: image.width,
      height: image.height,
    };
    const equivalent =
      options.format === job.file.type &&
      image.width === image.sourceWidth &&
      image.height === image.sourceHeight;
    return this.tools.keepSmaller(job.file, output, equivalent);
  }

  async convert(
    job: MediaJob,
    settings: ImageConvertSettings,
    context: JobContext,
  ): Promise<ProcessedOutput> {
    const options = convertEncodeOptions(settings);
    const image = await this.encode(job, options, context, 'job.stage.converting');
    return {
      blob: image.blob,
      fileName: outputFileName(job.file.name, IMAGE_FORMAT_EXTENSIONS[options.format]),
      width: image.width,
      height: image.height,
    };
  }

  async resize(
    job: MediaJob,
    settings: ImageResizeSettings,
    context: JobContext,
  ): Promise<ProcessedOutput> {
    await this.capabilities.ready;
    const options = resizeEncodeOptions(settings, job.file.type, this.capabilities.encodable());
    const image = await this.encode(job, options, context, 'job.stage.resizing');
    return {
      blob: image.blob,
      fileName: outputFileName(
        job.file.name,
        IMAGE_FORMAT_EXTENSIONS[options.format],
        `-${image.width}x${image.height}`,
      ),
      width: image.width,
      height: image.height,
    };
  }

  private async encode(
    job: MediaJob,
    options: ImageEncodeOptions,
    context: JobContext,
    stage: string,
  ): Promise<EncodedImage> {
    context.progress(0, stage);
    const image = await this.engine.encode(job.file, options, context.signal);
    context.info({ width: image.sourceWidth, height: image.sourceHeight });
    return image;
  }
}
