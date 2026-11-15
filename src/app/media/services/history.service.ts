import { Injectable, computed } from '@angular/core';
import { MediaJob, MediaKind } from '../models/media-job.model';
import { persistedSignal } from '../utils/persisted-signal';

export interface HistoryEntry {
  id: string;
  tool: string;
  kind: MediaKind;
  name: string;
  inputSize: number;
  outputSize: number;
  /** Epoch milliseconds. */
  at: number;
}

export interface HistoryState {
  files: number;
  images: number;
  videos: number;
  inputBytes: number;
  outputBytes: number;
  recent: HistoryEntry[];
}

const EMPTY: HistoryState = {
  files: 0,
  images: 0,
  videos: 0,
  inputBytes: 0,
  outputBytes: 0,
  recent: [],
};

const RECENT_LIMIT = 12;

/**
 * Totals and recent activity for the dashboard, kept in localStorage.
 * Only metadata (names and sizes) is stored, never file contents.
 */
@Injectable({ providedIn: 'root' })
export class HistoryService {
  readonly state = persistedSignal<HistoryState>('compressify.history', EMPTY);

  readonly savedBytes = computed(() =>
    Math.max(0, this.state().inputBytes - this.state().outputBytes),
  );
  readonly savedRatio = computed(() => {
    const { inputBytes, outputBytes } = this.state();
    return inputBytes > 0 ? Math.max(0, (inputBytes - outputBytes) / inputBytes) : 0;
  });
  readonly recent = computed(() => (Array.isArray(this.state().recent) ? this.state().recent : []));

  record(job: MediaJob, tool: string): void {
    const result = job.result;
    if (!result) return;
    const entry: HistoryEntry = {
      id: job.id,
      tool,
      kind: job.kind,
      name: result.fileName,
      inputSize: job.file.size,
      outputSize: result.size,
      at: Date.now(),
    };
    this.state.update((state) => ({
      files: state.files + 1,
      images: state.images + (job.kind === 'image' ? 1 : 0),
      videos: state.videos + (job.kind === 'video' ? 1 : 0),
      inputBytes: state.inputBytes + entry.inputSize,
      outputBytes: state.outputBytes + entry.outputSize,
      recent: [entry, ...(Array.isArray(state.recent) ? state.recent : [])].slice(0, RECENT_LIMIT),
    }));
  }

  clear(): void {
    this.state.set(EMPTY);
  }
}
