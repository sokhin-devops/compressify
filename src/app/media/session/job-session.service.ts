import { DestroyRef, EnvironmentInjector, Injectable, effect, inject } from '@angular/core';
import { readText, storageKeys, writeText } from '../../core/utils/storage.utils';
import { JobQueue } from '../queue/job-queue';
import { ActivityService } from '../services/activity.service';
import { JOB_STORAGE } from './job-storage';
import { ToolSession } from './tool-session';

/** sessionStorage: this tab's session id (survives reloads, not closing the tab). */
const SESSION_KEY = 'compressify.session';
/** localStorage, per session: when its tab was last seen alive. */
const SEEN_PREFIX = 'compressify.seen.';
/** Web Lock held by each open tab for its session. */
const LOCK_PREFIX = 'compressify-session:';
const TICK_MS = 30_000;
/** How long to wait for a session's lock (a reloading tab frees it at once). */
const CLAIM_TIMEOUT_MS = 3_000;
/** A reloading tab has let go of its lock for a moment: leave its files alone. */
const RELOAD_GRACE_MS = 30_000;
/** Without Web Locks, a tab that missed several heartbeats is gone. */
const STALE_MS = 3 * 60_000;

function newSessionId(): string {
  return (
    globalThis.crypto?.randomUUID?.() ??
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
  );
}

/**
 * Takes the lock for the rest of the page's life. Resolves false when it is
 * still taken after `timeoutMs`, and true when Web Locks are not supported.
 */
function holdLock(name: string, timeoutMs: number): Promise<boolean> {
  const locks = globalThis.navigator?.locks;
  if (!locks) return Promise.resolve(true);
  return new Promise((resolve) => {
    locks
      .request(name, { signal: AbortSignal.timeout(timeoutMs) }, () => {
        resolve(true);
        return new Promise<never>(() => undefined);
      })
      .catch(() => resolve(false));
  });
}

/** Names of the Web Locks held by open tabs; null without Web Locks. */
async function heldLocks(): Promise<Set<string> | null> {
  const locks = globalThis.navigator?.locks;
  if (!locks) return null;
  try {
    const { held = [] } = await locks.query();
    return new Set(held.map((lock) => lock.name ?? ''));
  } catch {
    return null;
  }
}

/**
 * Keeps every tool's list for the life of the browser tab, so a page reload
 * brings it back and restarts interrupted work.
 *
 * Files and results go to IndexedDB under this tab's session id, which lives
 * in sessionStorage. While open, each tab holds a Web Lock named after its
 * session; the files of sessions whose lock is free belong to closed tabs and
 * are deleted, at start-up and then every 30 seconds.
 */
@Injectable({ providedIn: 'root' })
export class JobSessionService {
  private readonly storage = inject(JOB_STORAGE);
  private readonly injector = inject(EnvironmentInjector);
  private readonly activity = inject(ActivityService);
  /** This tab's session id; null when lists cannot be kept (no IndexedDB or sessionStorage). */
  private readonly session = this.claim();

  constructor() {
    const destroyRef = inject(DestroyRef);

    if (this.storage) {
      const touch = () => void this.session.then((id) => id && this.markSeen(id));
      const timer = setInterval(() => {
        touch();
        void this.purge();
      }, TICK_MS);
      window.addEventListener('pagehide', touch);
      void this.purge();
      destroyRef.onDestroy(() => {
        clearInterval(timer);
        window.removeEventListener('pagehide', touch);
      });
    }

    // Work in progress starts over after a reload: ask before leaving.
    effect((onCleanup) => {
      if (this.activity.processing() === 0) return;
      const warn = (event: BeforeUnloadEvent) => {
        event.preventDefault();
        event.returnValue = true; // Older browsers.
      };
      window.addEventListener('beforeunload', warn);
      onCleanup(() => window.removeEventListener('beforeunload', warn));
    });
  }

  /** Restores the queue's saved jobs, then saves each change to them. */
  attach(queue: JobQueue): void {
    const tool = new ToolSession(queue.config.id, this.storage, this.session);
    void tool.restore().then((saved) => {
      const restored = queue.restore(saved);
      tool.start(queue.jobs(), queue.running());
      if (tool.wasRunning && restored.some((job) => job.status === 'queued')) queue.start();
    });
    effect(() => tool.sync(queue.jobs(), queue.running()), { injector: this.injector });
  }

  /** Tools that have jobs saved in this tab's session. */
  async savedTools(): Promise<string[]> {
    const session = await this.session;
    if (!session || !this.storage) return [];
    const keys = await this.storage.keys().catch(() => [] as string[]);
    const tools = keys
      .filter((key) => key.startsWith(`${session}/`))
      .map((key) => key.split('/')[1] ?? '');
    return [...new Set(tools)];
  }

  private async claim(): Promise<string | null> {
    if (!this.storage) return null;
    let id = readText('session', SESSION_KEY);
    // A duplicated tab copies sessionStorage; if the lock stays taken, the
    // session belongs to another open tab, so this one starts a new session.
    if (!id || !(await holdLock(LOCK_PREFIX + id, CLAIM_TIMEOUT_MS))) {
      id = newSessionId();
      writeText('session', SESSION_KEY, id);
      if (readText('session', SESSION_KEY) !== id) return null; // sessionStorage blocked.
      await holdLock(LOCK_PREFIX + id, CLAIM_TIMEOUT_MS);
    }
    this.markSeen(id);
    return id;
  }

  private markSeen(id: string): void {
    writeText('local', SEEN_PREFIX + id, String(Date.now()));
  }

  /** Deletes the files of sessions whose tab was closed. */
  private async purge(): Promise<void> {
    const own = await this.session;
    if (!own || !this.storage) return;
    try {
      const held = await heldLocks();
      const now = Date.now();
      const isOpen = (session: string) => {
        const seen = Number(readText('local', SEEN_PREFIX + session)) || 0;
        return held
          ? held.has(LOCK_PREFIX + session) || now - seen < RELOAD_GRACE_MS
          : now - seen < STALE_MS;
      };

      const sessions = new Set((await this.storage.keys()).map((key) => key.split('/')[0] ?? ''));
      for (const session of sessions) {
        if (session === own || isOpen(session)) continue;
        await this.storage.deletePrefix(`${session}/`);
        writeText('local', SEEN_PREFIX + session, null);
      }
      // Markers of tabs that never saved anything.
      for (const key of storageKeys('local', SEEN_PREFIX)) {
        const session = key.slice(SEEN_PREFIX.length);
        const seen = Number(readText('local', key)) || 0;
        if (
          session !== own &&
          !sessions.has(session) &&
          now - seen > STALE_MS &&
          !isOpen(session)
        ) {
          writeText('local', key, null);
        }
      }
    } catch {
      // Storage busy or unavailable: try again on the next tick.
    }
  }
}
