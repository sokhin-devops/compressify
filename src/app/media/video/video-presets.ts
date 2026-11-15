import { QualityPreset } from '../models/preset.model';
import { VideoCompressOptions } from '../models/video-options.model';

export interface VideoCompressSettings extends VideoCompressOptions {
  preset: QualityPreset;
}

export const VIDEO_PRESETS: Record<Exclude<QualityPreset, 'custom'>, VideoCompressOptions> = {
  high: { crf: 23, resolution: 'original', speed: 'veryfast', fps: 'original', audio: 128 },
  balanced: { crf: 28, resolution: 1080, speed: 'veryfast', fps: 'original', audio: 96 },
  small: { crf: 32, resolution: 720, speed: 'veryfast', fps: 30, audio: 64 },
};

export const DEFAULT_VIDEO_COMPRESS: VideoCompressSettings = {
  preset: 'balanced',
  ...VIDEO_PRESETS.balanced,
};

/** The effective options: a preset's values, or the custom fields. */
export function videoCompressOptions(settings: VideoCompressSettings): VideoCompressOptions {
  if (settings.preset !== 'custom') {
    return VIDEO_PRESETS[settings.preset];
  }
  const { preset: _preset, ...custom } = settings;
  return custom;
}
