/** Longest-edge cap expressed as the short side, like "720p" (portrait videos are handled too). */
export type VideoResolution = 'original' | 2160 | 1440 | 1080 | 720 | 480 | 360;

export type EncoderSpeed = 'ultrafast' | 'superfast' | 'veryfast' | 'faster' | 'fast' | 'medium';

export type FrameRate = 'original' | 60 | 30 | 24;

/** Audio bitrate in kbit/s, or remove the audio track. */
export type AudioMode = 'remove' | 64 | 96 | 128 | 160;

export interface VideoCompressOptions {
  /** H.264 constant rate factor: 18 (visually lossless) … 40 (very small). */
  crf: number;
  resolution: VideoResolution;
  speed: EncoderSpeed;
  fps: FrameRate;
  audio: AudioMode;
}

export type VideoTarget = 'mp4' | 'webm' | 'mov' | 'mkv' | 'gif' | 'mp3';

export type ConvertQuality = 'high' | 'balanced' | 'small';

export interface VideoConvertOptions {
  target: VideoTarget;
  quality: ConvertQuality;
  resolution: VideoResolution;
  /** Copy the streams without re-encoding (mp4, mov, mkv only). */
  streamCopy: boolean;
  gifFps: number;
  /** Maximum GIF width in pixels. */
  gifWidth: number;
}

export interface VideoTargetInfo {
  extension: string;
  mime: string;
  label: string;
  /** Translation key. */
  description: string;
  icon: string;
  audioOnly?: boolean;
  supportsCopy?: boolean;
}

export const VIDEO_TARGETS: Record<VideoTarget, VideoTargetInfo> = {
  mp4: {
    extension: 'mp4',
    mime: 'video/mp4',
    label: 'MP4',
    description: 'videoConvert.targets.mp4',
    icon: 'pi pi-video',
    supportsCopy: true,
  },
  webm: {
    extension: 'webm',
    mime: 'video/webm',
    label: 'WebM',
    description: 'videoConvert.targets.webm',
    icon: 'pi pi-globe',
  },
  mov: {
    extension: 'mov',
    mime: 'video/quicktime',
    label: 'MOV',
    description: 'videoConvert.targets.mov',
    icon: 'pi pi-apple',
    supportsCopy: true,
  },
  mkv: {
    extension: 'mkv',
    mime: 'video/x-matroska',
    label: 'MKV',
    description: 'videoConvert.targets.mkv',
    icon: 'pi pi-box',
    supportsCopy: true,
  },
  gif: {
    extension: 'gif',
    mime: 'image/gif',
    label: 'GIF',
    description: 'videoConvert.targets.gif',
    icon: 'pi pi-images',
  },
  mp3: {
    extension: 'mp3',
    mime: 'audio/mpeg',
    label: 'MP3',
    description: 'videoConvert.targets.mp3',
    icon: 'pi pi-volume-up',
    audioOnly: true,
  },
};
