import {
  AudioMode,
  EncoderSpeed,
  FrameRate,
  VideoResolution,
} from '../../media/models/video-options.model';

/** Select options shared by the video pages (labels are translation keys or plain text). */
export interface Choice<T> {
  value: T;
  label: string;
}

export const RESOLUTION_CHOICES: Choice<VideoResolution>[] = [
  { value: 'original', label: 'video.resolution.original' },
  { value: 2160, label: 'video.resolution.2160' },
  { value: 1440, label: 'video.resolution.1440' },
  { value: 1080, label: 'video.resolution.1080' },
  { value: 720, label: 'video.resolution.720' },
  { value: 480, label: 'video.resolution.480' },
  { value: 360, label: 'video.resolution.360' },
];

export const FPS_CHOICES: Choice<FrameRate>[] = [
  { value: 'original', label: 'video.fps.original' },
  { value: 60, label: 'video.fps.60' },
  { value: 30, label: 'video.fps.30' },
  { value: 24, label: 'video.fps.24' },
];

export const SPEED_CHOICES: Choice<EncoderSpeed>[] = [
  { value: 'ultrafast', label: 'video.speed.ultrafast' },
  { value: 'superfast', label: 'video.speed.superfast' },
  { value: 'veryfast', label: 'video.speed.veryfast' },
  { value: 'faster', label: 'video.speed.faster' },
  { value: 'fast', label: 'video.speed.fast' },
  { value: 'medium', label: 'video.speed.medium' },
];

export const AUDIO_CHOICES: Choice<AudioMode>[] = [
  { value: 160, label: 'video.audio.160' },
  { value: 128, label: 'video.audio.128' },
  { value: 96, label: 'video.audio.96' },
  { value: 64, label: 'video.audio.64' },
  { value: 'remove', label: 'video.audio.remove' },
];
