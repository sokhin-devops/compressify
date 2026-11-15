import { EncodedImage, ImageEncodeOptions } from '../models/image-options.model';

export type ImageTask =
  | { type: 'encode'; file: Blob; options: ImageEncodeOptions }
  | { type: 'thumbnail'; file: Blob; size: number };

export type ImageWorkerRequest = ImageTask & { id: number };

export type ImageWorkerResponse =
  | { id: number; ok: true; image: EncodedImage }
  | { id: number; ok: false; error: string; params?: Record<string, unknown> };
