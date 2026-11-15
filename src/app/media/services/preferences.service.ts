import { Injectable, computed, inject } from '@angular/core';
import { persistedSignal } from '../utils/persisted-signal';
import { CapabilitiesService } from './capabilities.service';

export interface Preferences {
  /** Start compressing images as soon as they are added. */
  autoStartImages: boolean;
  /** Start video jobs as soon as they are added (off: videos take long, check settings first). */
  autoStartVideos: boolean;
  /** Return the original file when the compressed result would be larger. */
  keepOriginalIfLarger: boolean;
  /** Appended to compressed file names, e.g. "photo-compressed.jpg". */
  fileSuffix: string;
  /** Parallel image jobs; 0 = automatic. */
  imageConcurrency: number;
  /** Unload FFmpeg after a minute without video work to free memory. */
  unloadIdleVideoEngine: boolean;
  /** Ask before clearing a list that has unsaved results. */
  confirmClear: boolean;
}

export const DEFAULT_PREFERENCES: Preferences = {
  autoStartImages: true,
  autoStartVideos: false,
  keepOriginalIfLarger: true,
  fileSuffix: '-compressed',
  imageConcurrency: 0,
  unloadIdleVideoEngine: true,
  confirmClear: true,
};

/** App-wide defaults from Settings › General, saved in localStorage. */
@Injectable({ providedIn: 'root' })
export class PreferencesService {
  private readonly capabilities = inject(CapabilitiesService);

  readonly state = persistedSignal<Preferences>('compressify.preferences', DEFAULT_PREFERENCES);

  readonly imageConcurrency = computed(() => {
    const chosen = this.state().imageConcurrency;
    return chosen > 0 ? Math.min(chosen, 8) : this.capabilities.defaultParallelism;
  });

  update(patch: Partial<Preferences>): void {
    this.state.update((current) => ({ ...current, ...patch }));
  }

  reset(): void {
    this.state.set(DEFAULT_PREFERENCES);
  }
}
