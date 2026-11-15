/** Pastel accents from the design tokens (--tone-*); same values as StatTone. */
export type ToolTone = 'peach' | 'teal' | 'lavender' | 'sky' | 'mint' | 'pink';

export type ToolId =
  | 'image-compress'
  | 'image-convert'
  | 'image-resize'
  | 'video-compress'
  | 'video-convert'
  | 'batch';

export interface ToolDefinition {
  id: ToolId;
  /** Translation keys. */
  label: string;
  description: string;
  icon: string;
  route: string;
  tone: ToolTone;
}

/** The tools as shown on the dashboard and in the activity indicator. */
export const TOOLS: readonly ToolDefinition[] = [
  {
    id: 'image-compress',
    label: 'menu.imageCompressor',
    description: 'tools.imageCompressText',
    icon: 'pi pi-image',
    route: '/image/compress',
    tone: 'mint',
  },
  {
    id: 'video-compress',
    label: 'menu.videoCompressor',
    description: 'tools.videoCompressText',
    icon: 'pi pi-video',
    route: '/video/compress',
    tone: 'lavender',
  },
  {
    id: 'batch',
    label: 'menu.batch',
    description: 'tools.batchText',
    icon: 'pi pi-objects-column',
    route: '/batch',
    tone: 'peach',
  },
  {
    id: 'image-convert',
    label: 'menu.imageConverter',
    description: 'tools.imageConvertText',
    icon: 'pi pi-sync',
    route: '/image/convert',
    tone: 'sky',
  },
  {
    id: 'image-resize',
    label: 'menu.imageResizer',
    description: 'tools.imageResizeText',
    icon: 'pi pi-expand',
    route: '/image/resize',
    tone: 'teal',
  },
  {
    id: 'video-convert',
    label: 'menu.videoConverter',
    description: 'tools.videoConvertText',
    icon: 'pi pi-arrow-right-arrow-left',
    route: '/video/convert',
    tone: 'pink',
  },
];

export function toolById(id: string): ToolDefinition | undefined {
  return TOOLS.find((tool) => tool.id === id);
}
