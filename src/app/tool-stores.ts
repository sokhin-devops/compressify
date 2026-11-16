import { EnvironmentInjector, Type, inject } from '@angular/core';
import { ToolId } from './core/config/tools.config';
import { writeText } from './core/utils/storage.utils';
import { JobSessionService } from './media/session/job-session.service';

/** Each tool's root store (lazy-loaded); creating one restores that tool's list. */
const TOOL_STORES: Record<ToolId, () => Promise<Type<unknown>>> = {
  'image-compress': () =>
    import('./features/image-compressor/image-compressor.store').then(
      (m) => m.ImageCompressorStore,
    ),
  'image-convert': () =>
    import('./features/image-converter/image-converter.store').then((m) => m.ImageConverterStore),
  'image-resize': () =>
    import('./features/image-resizer/image-resizer.store').then((m) => m.ImageResizerStore),
  'video-compress': () =>
    import('./features/video-compressor/video-compressor.store').then(
      (m) => m.VideoCompressorStore,
    ),
  'video-convert': () =>
    import('./features/video-converter/video-converter.store').then((m) => m.VideoConverterStore),
};

function isToolId(id: string): id is ToolId {
  return Object.hasOwn(TOOL_STORES, id);
}

/**
 * After a reload, brings back the list of every tool this tab had files in,
 * so the activity indicator shows them and interrupted work restarts before
 * the user opens that tool. Must run in an injection context.
 */
export function restoreSavedTools(): void {
  const injector = inject(EnvironmentInjector);
  // Older versions kept a processing history here; it is no longer used.
  writeText('local', 'compressify.history', null);
  void inject(JobSessionService)
    .savedTools()
    .then((tools) => {
      for (const tool of tools.filter(isToolId)) {
        void TOOL_STORES[tool]().then((store) => injector.get(store));
      }
    });
}
