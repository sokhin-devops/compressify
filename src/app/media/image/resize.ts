import { ResizeOptions } from '../models/image-options.model';

/** Browsers refuse canvases beyond these limits (Chrome/Firefox/Safari desktop). */
export const MAX_CANVAS_SIDE = 16384;
export const MAX_CANVAS_AREA = 16384 * 16384;

export interface SourceRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export interface ResizePlan {
  width: number;
  height: number;
  /** Part of the source to draw (the whole image unless cropping). */
  crop: SourceRect;
}

function positive(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
}

/** Output size and source crop for an image of `width × height`. */
export function planResize(width: number, height: number, options: ResizeOptions): ResizePlan {
  const whole: SourceRect = { sx: 0, sy: 0, sw: width, sh: height };
  const targetW = positive(options.width);
  const targetH = positive(options.height);
  let scale = 1;

  switch (options.mode) {
    case 'percent': {
      scale = (positive(options.percent) ?? 100) / 100;
      break;
    }
    case 'fit': {
      if (targetW || targetH) {
        scale = Math.min(
          targetW ? targetW / width : Infinity,
          targetH ? targetH / height : Infinity,
        );
        if (!options.allowUpscale) {
          scale = Math.min(scale, 1);
        }
      }
      break;
    }
    case 'cover': {
      if (targetW && targetH) {
        // Exact output size: scale to fill, then crop the overflow around the centre.
        const fill = Math.max(targetW / width, targetH / height);
        const sw = Math.min(width, targetW / fill);
        const sh = Math.min(height, targetH / fill);
        return {
          width: Math.round(targetW),
          height: Math.round(targetH),
          crop: { sx: (width - sw) / 2, sy: (height - sh) / 2, sw, sh },
        };
      }
      // Only one side given: behave like fit on that side.
      scale = targetW ? targetW / width : targetH ? targetH / height : 1;
      if (!options.allowUpscale) {
        scale = Math.min(scale, 1);
      }
      break;
    }
    case 'none':
      break;
  }

  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
    crop: whole,
  };
}

export function exceedsCanvasLimits(width: number, height: number): boolean {
  return width > MAX_CANVAS_SIDE || height > MAX_CANVAS_SIDE || width * height > MAX_CANVAS_AREA;
}
