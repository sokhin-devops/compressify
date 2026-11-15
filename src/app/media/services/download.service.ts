import { DOCUMENT, Injectable, inject } from '@angular/core';
import { MediaJob } from '../models/media-job.model';
import { uniqueNames } from '../utils/file-name';
import { createZip } from '../utils/zip';

/** Long enough for the browser to start reading a large download. */
const REVOKE_AFTER_MS = 60_000;

@Injectable({ providedIn: 'root' })
export class DownloadService {
  private readonly document = inject(DOCUMENT);

  /** Saves a blob. Pass `url` to reuse an existing object URL (it is then not revoked). */
  save(blob: Blob, fileName: string, url?: string): void {
    const href = url ?? URL.createObjectURL(blob);
    const link = this.document.createElement('a');
    link.href = href;
    link.download = fileName;
    link.rel = 'noopener';
    link.style.display = 'none';
    this.document.body.appendChild(link);
    link.click();
    link.remove();
    if (!url) {
      setTimeout(() => URL.revokeObjectURL(href), REVOKE_AFTER_MS);
    }
  }

  saveResult(job: MediaJob): void {
    if (job.result) {
      this.save(job.result.blob, job.result.fileName, job.result.url);
    }
  }

  /** One finished job downloads directly; several are bundled in a ZIP. */
  async saveAll(jobs: readonly MediaJob[], zipName: string, signal?: AbortSignal): Promise<number> {
    const finished = jobs.filter((job) => job.status === 'done' && job.result);
    if (finished.length === 0) return 0;
    if (finished.length === 1) {
      this.saveResult(finished[0]!);
      return 1;
    }
    const names = uniqueNames(finished.map((job) => job.result!.fileName));
    const zip = await createZip(
      finished.map((job, index) => ({
        name: names[index]!,
        data: job.result!.blob,
        lastModified: new Date(job.file.lastModified || Date.now()),
      })),
      { signal },
    );
    this.save(zip, zipName);
    return finished.length;
  }
}
