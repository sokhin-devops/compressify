import { Injectable, inject } from '@angular/core';
import { JobContext, JobError, MediaJob, ProcessedOutput } from '../models/media-job.model';
import { VIDEO_TARGETS, VideoConvertOptions } from '../models/video-options.model';
import { ToolQueueFactory } from '../services/tool-queue.factory';
import { outputFileName } from '../utils/file-name';
import { compressArgs, convertArgs } from './ffmpeg-args';
import { VideoEngineService } from './video-engine.service';
import { VideoCompressSettings, videoCompressOptions } from './video-presets';

/** Turns a tool's settings into FFmpeg runs and output files. */
@Injectable({ providedIn: 'root' })
export class VideoJobsService {
  private readonly engine = inject(VideoEngineService);
  private readonly tools = inject(ToolQueueFactory);

  async compress(
    job: MediaJob,
    settings: VideoCompressSettings,
    context: JobContext,
  ): Promise<ProcessedOutput> {
    const options = videoCompressOptions(settings);
    const blob = await this.engine.run(
      {
        file: job.file,
        extension: 'mp4',
        mime: 'video/mp4',
        args: (input, output) => compressArgs(input, output, options),
        duration: () => context.currentInfo().duration,
      },
      context,
    );
    const output: ProcessedOutput = {
      blob,
      fileName: outputFileName(job.file.name, 'mp4', this.tools.fileSuffix),
    };
    return this.tools.keepSmaller(job.file, output, job.file.type === 'video/mp4');
  }

  async convert(
    job: MediaJob,
    options: VideoConvertOptions,
    context: JobContext,
  ): Promise<ProcessedOutput> {
    const target = VIDEO_TARGETS[options.target];
    const streamCopy = options.streamCopy && target.supportsCopy === true;
    try {
      const blob = await this.engine.run(
        {
          file: job.file,
          extension: target.extension,
          mime: target.mime,
          args: (input, output) => convertArgs(input, output, { ...options, streamCopy }),
          duration: () => context.currentInfo().duration,
        },
        context,
      );
      return { blob, fileName: outputFileName(job.file.name, target.extension) };
    } catch (error) {
      // Copying fails when the codecs do not fit the container; say how to fix it.
      if (streamCopy && error instanceof JobError && error.message === 'job.error.ffmpeg') {
        throw new JobError('job.error.streamCopy', undefined, error.detail);
      }
      throw error;
    }
  }
}
