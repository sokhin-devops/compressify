import {
  ConvertQuality,
  VideoCompressOptions,
  VideoConvertOptions,
  VideoResolution,
} from '../models/video-options.model';

/**
 * FFmpeg command lines, as pure functions so they can be unit-tested.
 * Arguments are passed to ffmpeg.wasm as an array (no shell), so filter
 * expressions only need FFmpeg's own quoting.
 */

/**
 * Scales so the short side is at most `resolution` (720 → 1280×720 or 720×1280),
 * never upscales, and keeps both dimensions even as yuv420p requires.
 */
export function scaleFilter(resolution: VideoResolution): string {
  if (resolution === 'original') {
    return 'scale=trunc(iw/2)*2:trunc(ih/2)*2';
  }
  const n = resolution;
  return (
    `scale='if(gte(iw,ih),-2,trunc(min(${n},iw)/2)*2)'` +
    `:'if(gte(iw,ih),trunc(min(${n},ih)/2)*2,-2)'`
  );
}

/** Removes metadata such as GPS location and device names from the output. */
const STRIP_METADATA = ['-map_metadata', '-1'];

export function compressArgs(input: string, output: string, o: VideoCompressOptions): string[] {
  const filters = [...(o.fps === 'original' ? [] : [`fps=${o.fps}`]), scaleFilter(o.resolution)];
  const audio =
    o.audio === 'remove' ? ['-an'] : ['-map', '0:a:0?', '-c:a', 'aac', '-b:a', `${o.audio}k`];
  return [
    '-i',
    input,
    '-map',
    '0:v:0',
    ...audio,
    ...STRIP_METADATA,
    '-vf',
    filters.join(','),
    '-c:v',
    'libx264',
    '-preset',
    o.speed,
    '-crf',
    String(o.crf),
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    output,
  ];
}

const H264_CRF: Record<ConvertQuality, number> = { high: 22, balanced: 26, small: 30 };
const VP9_CRF: Record<ConvertQuality, number> = { high: 30, balanced: 35, small: 40 };
const AUDIO_KBPS: Record<ConvertQuality, number> = { high: 160, balanced: 128, small: 96 };
const MP3_VBR: Record<ConvertQuality, number> = { high: 2, balanced: 4, small: 6 };
const GIF_COLORS: Record<ConvertQuality, number> = { high: 256, balanced: 192, small: 128 };

export function convertArgs(input: string, output: string, o: VideoConvertOptions): string[] {
  const head = ['-i', input];
  const scale = scaleFilter(o.resolution);

  switch (o.target) {
    case 'mp3':
      return [
        ...head,
        '-vn',
        ...STRIP_METADATA,
        '-c:a',
        'libmp3lame',
        '-q:a',
        String(MP3_VBR[o.quality]),
        output,
      ];

    case 'gif': {
      const fps = Math.min(30, Math.max(1, Math.round(o.gifFps)));
      const width = Math.max(16, Math.round(o.gifWidth));
      const graph =
        `fps=${fps},scale='min(${width},iw)':-1:flags=lanczos,split[s0][s1];` +
        `[s0]palettegen=max_colors=${GIF_COLORS[o.quality]}:stats_mode=diff[p];` +
        `[s1][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle`;
      return [...head, '-an', ...STRIP_METADATA, '-vf', graph, '-loop', '0', output];
    }

    case 'webm':
      return [
        ...head,
        '-map',
        '0:v:0',
        '-map',
        '0:a:0?',
        ...STRIP_METADATA,
        '-vf',
        scale,
        '-c:v',
        'libvpx-vp9',
        '-crf',
        String(VP9_CRF[o.quality]),
        '-b:v',
        '0',
        // Fastest VP9 settings: browser encoding is single-threaded.
        '-deadline',
        'realtime',
        '-cpu-used',
        '8',
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'libopus',
        '-b:a',
        `${Math.min(AUDIO_KBPS[o.quality], 128)}k`,
        output,
      ];

    case 'mp4':
    case 'mov':
    case 'mkv': {
      const faststart = o.target === 'mkv' ? [] : ['-movflags', '+faststart'];
      if (o.streamCopy) {
        return [
          ...head,
          '-map',
          '0:v?',
          '-map',
          '0:a?',
          ...STRIP_METADATA,
          '-c',
          'copy',
          ...faststart,
          output,
        ];
      }
      return [
        ...head,
        '-map',
        '0:v:0',
        '-map',
        '0:a:0?',
        ...STRIP_METADATA,
        '-vf',
        scale,
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-crf',
        String(H264_CRF[o.quality]),
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'aac',
        '-b:a',
        `${AUDIO_KBPS[o.quality]}k`,
        ...faststart,
        output,
      ];
    }
  }
}

/** "01:02:03.45" → 3723.45 seconds. */
export function parseTimestamp(value: string): number | null {
  const match = /^(\d+):(\d{1,2}):(\d{1,2}(?:\.\d+)?)$/.exec(value.trim());
  if (!match) return null;
  return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
}

/** Total duration from FFmpeg's input banner: "  Duration: 00:00:12.48, start: …". */
export function parseDurationLine(line: string): number | null {
  const match = /Duration:\s*(\d+:\d{1,2}:\d{1,2}(?:\.\d+)?)/.exec(line);
  return match ? parseTimestamp(match[1]!) : null;
}

/** Encoded position from a progress line: "frame=  120 … time=00:00:04.00 bitrate=…". */
export function parseProgressTime(line: string): number | null {
  const match = /time=\s*(-?\d+:\d{1,2}:\d{1,2}(?:\.\d+)?)/.exec(line);
  return match && !match[1]!.startsWith('-') ? parseTimestamp(match[1]!) : null;
}
