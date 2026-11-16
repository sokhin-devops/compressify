import { InjectionToken } from '@angular/core';
import { SavedJob } from '../queue/job-queue';

/** A saved job without its input file. `key` is `<session>/<tool>/<job id>`. */
export interface StoredJob extends Omit<SavedJob, 'file' | 'result'> {
  key: string;
  /** Position in the list. */
  order: number;
  result?: StoredResult;
}

export interface StoredResult extends Omit<NonNullable<SavedJob['result']>, 'blob'> {
  /** Absent when the result is the input file itself (original kept). */
  blob?: Blob;
}

export interface StoredEntry {
  job: StoredJob;
  file: File;
}

/** Where session jobs are kept. Keys are `<session>/<tool>/<job id>`. */
export interface JobStorage {
  /** Jobs whose key starts with `prefix`, with their input files, in list order. */
  load(prefix: string): Promise<StoredEntry[]>;
  /** Saves a new job together with its input file. */
  add(job: StoredJob, file: File): Promise<void>;
  /** Updates a job; its input file stays. */
  put(job: StoredJob): Promise<void>;
  delete(key: string): Promise<void>;
  deletePrefix(prefix: string): Promise<void>;
  /** Every saved job key. */
  keys(): Promise<string[]>;
}

const DB_NAME = 'compressify-session';
const DB_VERSION = 1;
/** `{ key, file }`: written once per job, so large inputs are copied only once. */
const INPUTS = 'inputs';
/** StoredJob records, rewritten when a job changes. */
const JOBS = 'jobs';

function prefixRange(prefix: string): IDBKeyRange {
  return IDBKeyRange.bound(prefix, `${prefix}￿`);
}

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function completion(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new DOMException('Aborted', 'AbortError'));
  });
}

/** JobStorage on IndexedDB, without dependencies. */
export class IdbJobStorage implements JobStorage {
  private db?: Promise<IDBDatabase>;

  async load(prefix: string): Promise<StoredEntry[]> {
    const tx = (await this.open()).transaction([JOBS, INPUTS], 'readonly');
    const range = prefixRange(prefix);
    const [jobs, inputs] = await Promise.all([
      request<StoredJob[]>(tx.objectStore(JOBS).getAll(range)),
      request<{ key: string; file: File }[]>(tx.objectStore(INPUTS).getAll(range)),
    ]);
    const files = new Map(inputs.map((input) => [input.key, input.file]));
    return jobs
      .flatMap((job) => {
        const file = files.get(job.key);
        return file instanceof Blob ? [{ job, file }] : [];
      })
      .sort((a, b) => a.job.order - b.job.order);
  }

  async add(job: StoredJob, file: File): Promise<void> {
    const tx = (await this.open()).transaction([JOBS, INPUTS], 'readwrite');
    tx.objectStore(INPUTS).put({ key: job.key, file });
    tx.objectStore(JOBS).put(job);
    await completion(tx);
  }

  async put(job: StoredJob): Promise<void> {
    const tx = (await this.open()).transaction(JOBS, 'readwrite');
    tx.objectStore(JOBS).put(job);
    await completion(tx);
  }

  delete(key: string): Promise<void> {
    return this.remove(key);
  }

  deletePrefix(prefix: string): Promise<void> {
    return this.remove(prefixRange(prefix));
  }

  async keys(): Promise<string[]> {
    const tx = (await this.open()).transaction(INPUTS, 'readonly');
    const keys = await request(tx.objectStore(INPUTS).getAllKeys());
    return keys.filter((key): key is string => typeof key === 'string');
  }

  private async remove(query: string | IDBKeyRange): Promise<void> {
    const tx = (await this.open()).transaction([JOBS, INPUTS], 'readwrite');
    tx.objectStore(JOBS).delete(query);
    tx.objectStore(INPUTS).delete(query);
    await completion(tx);
  }

  private open(): Promise<IDBDatabase> {
    this.db ??= new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(INPUTS)) db.createObjectStore(INPUTS, { keyPath: 'key' });
        if (!db.objectStoreNames.contains(JOBS)) db.createObjectStore(JOBS, { keyPath: 'key' });
      };
      req.onsuccess = () => {
        const db = req.result;
        // Let a newer version of the app upgrade the database; reopen on next use.
        db.onversionchange = () => {
          db.close();
          this.db = undefined;
        };
        db.onclose = () => (this.db = undefined);
        resolve(db);
      };
      req.onerror = () => reject(req.error);
    }).catch((error: unknown) => {
      this.db = undefined;
      throw error;
    });
    return this.db;
  }
}

/** Null where IndexedDB is missing: lists are then kept in memory only. */
export const JOB_STORAGE = new InjectionToken<JobStorage | null>('JOB_STORAGE', {
  providedIn: 'root',
  factory: () => (typeof indexedDB === 'undefined' ? null : new IdbJobStorage()),
});
