import {
  compressArgs,
  convertArgs,
  parseDurationLine,
  parseProgressTime,
  parseTimestamp,
  scaleFilter,
} from './ffmpeg-args';
import { DEFAULT_VIDEO_COMPRESS, VIDEO_PRESETS, videoCompressOptions } from './video-presets';
import { VideoConvertOptions } from '../models/video-options.model';

const CONVERT: VideoConvertOptions = {
  target: 'mp4',
  quality: 'balanced',
  resolution: 'original',
  streamCopy: false,
  gifFps: 12,
  gifWidth: 480,
};

function valueAfter(args: string[], flag: string): string | undefined {
  const index = args.indexOf(flag);
  return index >= 0 ? args[index + 1] : undefined;
}

describe('ffmpeg args', () => {
  it('keeps even dimensions at the original size', () => {
    expect(scaleFilter('original')).toBe('scale=trunc(iw/2)*2:trunc(ih/2)*2');
  });

  it('caps the short side without upscaling, for landscape and portrait', () => {
    const filter = scaleFilter(720);
    expect(filter).toContain('min(720,ih)');
    expect(filter).toContain('min(720,iw)');
    expect(filter).toContain('gte(iw,ih)');
  });

  it('builds an H.264 compression command', () => {
    const args = compressArgs('/in/a.mov', '/out.mp4', VIDEO_PRESETS.balanced);
    expect(args[0]).toBe('-i');
    expect(args[1]).toBe('/in/a.mov');
    expect(args.at(-1)).toBe('/out.mp4');
    expect(valueAfter(args, '-c:v')).toBe('libx264');
    expect(valueAfter(args, '-crf')).toBe('28');
    expect(valueAfter(args, '-b:a')).toBe('96k');
    expect(valueAfter(args, '-pix_fmt')).toBe('yuv420p');
    expect(valueAfter(args, '-map_metadata')).toBe('-1');
    expect(args).toContain('+faststart');
  });

  it('adds the frame-rate filter before scaling and can drop audio', () => {
    const args = compressArgs('i', 'o.mp4', { ...VIDEO_PRESETS.small, audio: 'remove' });
    expect(valueAfter(args, '-vf')!.startsWith('fps=30,scale=')).toBe(true);
    expect(args).toContain('-an');
    expect(args).not.toContain('0:a:0?');
  });

  it('uses preset values unless the preset is custom', () => {
    expect(videoCompressOptions({ ...DEFAULT_VIDEO_COMPRESS, preset: 'high', crf: 40 }).crf).toBe(
      23,
    );
    expect(videoCompressOptions({ ...DEFAULT_VIDEO_COMPRESS, preset: 'custom', crf: 40 }).crf).toBe(
      40,
    );
  });

  it('copies streams for fast remuxing', () => {
    const args = convertArgs('i', 'o.mkv', { ...CONVERT, target: 'mkv', streamCopy: true });
    expect(valueAfter(args, '-c')).toBe('copy');
    expect(args).not.toContain('+faststart');
  });

  it('builds WebM, GIF and MP3 commands', () => {
    const webm = convertArgs('i', 'o.webm', { ...CONVERT, target: 'webm' });
    expect(valueAfter(webm, '-c:v')).toBe('libvpx-vp9');
    expect(valueAfter(webm, '-c:a')).toBe('libopus');

    const gif = convertArgs('i', 'o.gif', { ...CONVERT, target: 'gif', gifFps: 15, gifWidth: 640 });
    const graph = valueAfter(gif, '-vf')!;
    expect(graph).toContain('fps=15');
    expect(graph).toContain('min(640,iw)');
    expect(graph).toContain('palettegen');
    expect(graph).toContain('paletteuse');

    const mp3 = convertArgs('i', 'o.mp3', { ...CONVERT, target: 'mp3', quality: 'high' });
    expect(mp3).toContain('-vn');
    expect(valueAfter(mp3, '-c:a')).toBe('libmp3lame');
    expect(valueAfter(mp3, '-q:a')).toBe('2');
  });

  it('parses timestamps and log lines', () => {
    expect(parseTimestamp('01:02:03.50')).toBe(3723.5);
    expect(parseTimestamp('nonsense')).toBeNull();
    expect(parseDurationLine('  Duration: 00:00:12.48, start: 0.000000, bitrate: 1205 kb/s')).toBe(
      12.48,
    );
    expect(
      parseProgressTime('frame=  120 fps= 30 q=28.0 size=  512kB time=00:00:04.00 bitrate='),
    ).toBe(4);
    expect(parseProgressTime('time=N/A')).toBeNull();
    expect(parseProgressTime('time=-00:00:00.02')).toBeNull();
  });
});
