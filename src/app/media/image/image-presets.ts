import {
  IMAGE_FORMATS,
  ImageEncodeOptions,
  ImageFormat,
  ImageFormatChoice,
  ResizeMode,
} from '../models/image-options.model';
import { QualityPreset } from '../models/preset.model';

export interface ImageCompressSettings {
  preset: QualityPreset;
  /** 1..100, used by the custom preset. */
  quality: number;
  format: ImageFormatChoice;
  maxWidth: number | null;
  maxHeight: number | null;
  /** Target size in kB (custom, lossy formats). */
  targetKb: number | null;
}

export const IMAGE_PRESETS: Record<
  Exclude<QualityPreset, 'custom'>,
  { quality: number; maxSide: number | null }
> = {
  high: { quality: 0.9, maxSide: null },
  balanced: { quality: 0.8, maxSide: null },
  small: { quality: 0.65, maxSide: 1920 },
};

export const DEFAULT_IMAGE_COMPRESS: ImageCompressSettings = {
  preset: 'balanced',
  quality: 80,
  format: 'original',
  maxWidth: null,
  maxHeight: null,
  targetKb: null,
};

export interface ImageConvertSettings {
  format: ImageFormat;
  quality: number;
  /** Behind transparent areas when converting to JPEG. */
  background: string;
}

export const DEFAULT_IMAGE_CONVERT: ImageConvertSettings = {
  format: 'image/webp',
  quality: 85,
  background: '#ffffff',
};

export interface ImageResizeSettings {
  mode: Exclude<ResizeMode, 'none'>;
  width: number | null;
  height: number | null;
  percent: number;
  allowUpscale: boolean;
  format: ImageFormatChoice;
  quality: number;
}

export const DEFAULT_IMAGE_RESIZE: ImageResizeSettings = {
  mode: 'fit',
  width: 1920,
  height: 1080,
  percent: 50,
  allowUpscale: false,
  format: 'original',
  quality: 90,
};

/** Formats where "same as original" is not encodable fall back to a sensible one. */
export function resolveImageFormat(
  inputMime: string,
  choice: ImageFormatChoice,
  encodable: ReadonlySet<ImageFormat>,
): ImageFormat {
  if (choice !== 'original') {
    return encodable.has(choice) ? choice : 'image/jpeg';
  }
  const input = IMAGE_FORMATS.find((format) => format === inputMime);
  if (input && encodable.has(input)) {
    return input;
  }
  // GIF and icons usually rely on transparency or flat colours; others are photos.
  return /gif|icon|svg/.test(inputMime) ? 'image/png' : 'image/jpeg';
}

export function compressEncodeOptions(
  settings: ImageCompressSettings,
  inputMime: string,
  encodable: ReadonlySet<ImageFormat>,
): ImageEncodeOptions {
  const format = resolveImageFormat(inputMime, settings.format, encodable);
  if (settings.preset === 'custom') {
    const limited = !!(settings.maxWidth || settings.maxHeight);
    return {
      format,
      quality: Math.min(1, Math.max(0.01, settings.quality / 100)),
      resize: limited
        ? { mode: 'fit', width: settings.maxWidth, height: settings.maxHeight }
        : { mode: 'none' },
      targetBytes: settings.targetKb ? settings.targetKb * 1000 : null,
      background: '#ffffff',
    };
  }
  const preset = IMAGE_PRESETS[settings.preset];
  return {
    format,
    quality: preset.quality,
    resize: preset.maxSide
      ? { mode: 'fit', width: preset.maxSide, height: preset.maxSide }
      : { mode: 'none' },
    background: '#ffffff',
  };
}

export function convertEncodeOptions(settings: ImageConvertSettings): ImageEncodeOptions {
  return {
    format: settings.format,
    quality: Math.min(1, Math.max(0.01, settings.quality / 100)),
    resize: { mode: 'none' },
    background: settings.background,
  };
}

export function resizeEncodeOptions(
  settings: ImageResizeSettings,
  inputMime: string,
  encodable: ReadonlySet<ImageFormat>,
): ImageEncodeOptions {
  return {
    format: resolveImageFormat(inputMime, settings.format, encodable),
    quality: Math.min(1, Math.max(0.01, settings.quality / 100)),
    resize: {
      mode: settings.mode,
      width: settings.width,
      height: settings.height,
      percent: settings.percent,
      allowUpscale: settings.allowUpscale,
    },
    background: '#ffffff',
  };
}
