export type ImageFormat = 'image/jpeg' | 'image/png' | 'image/webp' | 'image/avif';

/** 'original' keeps the input format when the browser can encode it. */
export type ImageFormatChoice = 'original' | ImageFormat;

export const IMAGE_FORMATS: readonly ImageFormat[] = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
];

export const IMAGE_FORMAT_EXTENSIONS: Record<ImageFormat, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};

export const IMAGE_FORMAT_LABELS: Record<ImageFormat, string> = {
  'image/jpeg': 'JPEG',
  'image/png': 'PNG',
  'image/webp': 'WebP',
  'image/avif': 'AVIF',
};

/**
 * - `none`: keep the size.
 * - `fit`: scale down (or up when allowed) to fit inside width × height; either may be empty.
 * - `cover`: exactly width × height, scaled to fill and cropped around the centre.
 * - `percent`: scale both sides by `percent`.
 */
export type ResizeMode = 'none' | 'fit' | 'cover' | 'percent';

export interface ResizeOptions {
  mode: ResizeMode;
  width?: number | null;
  height?: number | null;
  percent?: number | null;
  /** Allow making images larger than the original (fit and cover). */
  allowUpscale?: boolean;
}

export interface ImageEncodeOptions {
  format: ImageFormat;
  /**
   * 0..1. For JPEG/WebP/AVIF it is the encoder quality. For PNG it sets the palette
   * size of the quantizer; 1 means lossless.
   */
  quality: number;
  resize: ResizeOptions;
  /** Aim for at most this many bytes (lossy formats only). */
  targetBytes?: number | null;
  /** Fill colour behind transparent pixels for formats without alpha (JPEG). */
  background: string;
}

export interface EncodedImage {
  blob: Blob;
  width: number;
  height: number;
  sourceWidth: number;
  sourceHeight: number;
}

/** Formats with an alpha channel. */
export function supportsAlpha(format: ImageFormat): boolean {
  return format !== 'image/jpeg';
}

export function isLossy(format: ImageFormat): boolean {
  return format !== 'image/png';
}
