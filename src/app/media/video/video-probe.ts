import { MediaInfo } from '../models/media-job.model';

export interface VideoProbe {
  info: MediaInfo;
  /** A small poster frame, when the browser can decode the video. */
  poster?: Blob;
}

const POSTER_SIZE = 160;

/**
 * Reads duration and dimensions with a <video> element and grabs a poster
 * frame. Containers or codecs the browser cannot play resolve to `{ info: {} }`;
 * FFmpeg still processes them.
 */
export function probeVideo(file: File, timeoutMs = 8000): Promise<VideoProbe> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    let settled = false;
    let info: MediaInfo = {};

    const finish = (poster?: Blob | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
      resolve(poster ? { info, poster } : { info });
    };
    const timer = setTimeout(() => finish(), timeoutMs);

    video.muted = true;
    video.preload = 'metadata';
    video.playsInline = true;
    video.onerror = () => finish();
    video.onloadedmetadata = () => {
      info = {
        width: video.videoWidth || undefined,
        height: video.videoHeight || undefined,
        duration: Number.isFinite(video.duration) ? video.duration : undefined,
      };
      if (!video.videoWidth) {
        finish();
        return;
      }
      // Seek a little in, so the poster is not a black first frame.
      video.currentTime = Math.min(1, (info.duration ?? 0) / 3);
    };
    video.onseeked = () => {
      try {
        const scale = Math.min(1, POSTER_SIZE / Math.max(video.videoWidth, video.videoHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
        canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
        canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => finish(blob), 'image/jpeg', 0.75);
      } catch {
        finish();
      }
    };
    video.src = url;
  });
}
