import { MediaJob } from '../models/media-job.model';
import { JobStorage, StoredEntry, StoredJob } from './job-storage';
import { MAX_SAVED_BYTES, ToolSession } from './tool-session';

/** JobStorage in memory, recording every write. */
class MemoryStorage implements JobStorage {
  readonly jobs = new Map<string, StoredJob>();
  readonly files = new Map<string, File>();
  readonly writes: string[] = [];
  failAdds = false;

  async load(prefix: string): Promise<StoredEntry[]> {
    return [...this.jobs.values()]
      .filter((job) => job.key.startsWith(prefix) && this.files.has(job.key))
      .map((job) => ({ job, file: this.files.get(job.key)! }))
      .sort((a, b) => a.job.order - b.job.order);
  }

  async add(job: StoredJob, file: File): Promise<void> {
    this.writes.push(`add ${job.id}`);
    if (this.failAdds) throw new DOMException('Full', 'QuotaExceededError');
    this.jobs.set(job.key, job);
    this.files.set(job.key, file);
  }

  async put(job: StoredJob): Promise<void> {
    this.writes.push(`put ${job.id} ${job.status}`);
    this.jobs.set(job.key, job);
  }

  async delete(key: string): Promise<void> {
    this.writes.push(`delete ${key.split('/').pop()}`);
    this.jobs.delete(key);
    this.files.delete(key);
  }

  async deletePrefix(prefix: string): Promise<void> {
    for (const key of [...this.jobs.keys()]) if (key.startsWith(prefix)) await this.delete(key);
  }

  async keys(): Promise<string[]> {
    return [...this.files.keys()];
  }
}

function file(name: string, size = 10): File {
  return new File([new Uint8Array(size)], name, { type: 'image/png' });
}

function job(id: string, patch: Partial<MediaJob> = {}): MediaJob {
  return {
    id,
    file: file(`${id}.png`),
    kind: 'image',
    status: 'queued',
    progress: 0,
    sourceUrl: `blob:${id}`,
    info: {},
    ...patch,
  };
}

function done(base: MediaJob, blob: Blob = new Blob(['out'])): MediaJob {
  return {
    ...base,
    status: 'done',
    progress: 1,
    optionsKey: 'a',
    result: {
      blob,
      url: `blob:${base.id}-out`,
      fileName: 'out.png',
      size: blob.size,
      keptOriginal: blob === base.file,
      elapsedMs: 5,
    },
  };
}

describe('ToolSession', () => {
  let storage: MemoryStorage;

  beforeEach(() => {
    storage = new MemoryStorage();
    sessionStorage.clear();
  });

  async function open(session = 's1'): Promise<ToolSession> {
    const tool = new ToolSession('image-compress', storage, Promise.resolve(session));
    await tool.restore();
    return tool;
  }

  it('saves nothing before start, so restoring cannot be overwritten', async () => {
    const tool = new ToolSession('image-compress', storage, Promise.resolve('s1'));
    tool.sync([job('a')], false);
    await tool.restore();
    await tool.flushed();
    expect(storage.writes).toEqual([]);
  });

  it('adds new jobs once and skips progress-only changes', async () => {
    const tool = await open();
    const a = job('a');
    tool.start([a], true);
    tool.sync([{ ...a, status: 'processing', progress: 0.4 }], true);
    tool.sync([{ ...a, status: 'processing', progress: 0.8 }], true);
    await tool.flushed();
    expect(storage.writes).toEqual(['add a']);
    expect(storage.jobs.get('s1/image-compress/a')?.status).toBe('queued');
  });

  it('saves results and deletes removed jobs', async () => {
    const tool = await open();
    const a = job('a');
    tool.start([a], false);
    const finished = done(a);
    tool.sync([finished], false);
    await tool.flushed();
    expect(storage.jobs.get('s1/image-compress/a')?.result?.blob?.size).toBe(3);

    tool.sync([], false);
    await tool.flushed();
    expect(storage.writes).toEqual(['add a', 'put a done', 'delete a']);
    expect(storage.jobs.size).toBe(0);
    expect(storage.files.size).toBe(0);
  });

  it('stores a kept original once and restores it from the input', async () => {
    const tool = await open();
    const a = job('a');
    tool.start([a], false);
    tool.sync([done(a, a.file)], false);
    await tool.flushed();
    expect(storage.jobs.get('s1/image-compress/a')?.result?.blob).toBeUndefined();

    const [restored] = await new ToolSession(
      'image-compress',
      storage,
      Promise.resolve('s1'),
    ).restore();
    expect(restored?.status).toBe('done');
    expect(restored?.result?.blob).toBe(storage.files.get('s1/image-compress/a'));
  });

  it('restores in list order and keeps restored jobs without writing them again', async () => {
    const first = await open();
    const a = job('a');
    const b = job('b');
    first.start([a, b], false);
    await first.flushed();

    const second = new ToolSession('image-compress', storage, Promise.resolve('s1'));
    const saved = await second.restore();
    expect(saved.map((entry) => entry.id)).toEqual(['a', 'b']);
    const restored = saved.map((entry) => job(entry.id, { file: entry.file }));
    storage.writes.length = 0;
    second.start(restored, false);
    await second.flushed();
    expect(storage.writes).toEqual([]);
  });

  it('keeps sessions and tools apart', async () => {
    const tool = await open('s1');
    tool.start([job('a')], false);
    await tool.flushed();
    expect(
      await new ToolSession('image-compress', storage, Promise.resolve('s2')).restore(),
    ).toEqual([]);
    expect(await new ToolSession('image-resize', storage, Promise.resolve('s1')).restore()).toEqual(
      [],
    );
  });

  it('does not save very large inputs', async () => {
    const tool = await open();
    const big = job('big', { file: { size: MAX_SAVED_BYTES + 1, name: 'big.mp4' } as File });
    tool.start([big], false);
    await tool.flushed();
    expect(storage.writes).toEqual([]);
  });

  it('drops a job whose write fails and does not retry it', async () => {
    const tool = await open();
    storage.failAdds = true;
    const a = job('a');
    tool.start([a], false);
    tool.sync([done(a)], false);
    await tool.flushed();
    expect(storage.writes).toEqual(['add a', 'delete a']);
  });

  it('remembers whether the tool was running for the next page load', async () => {
    const tool = await open();
    tool.start([job('a')], true);
    expect(new ToolSession('image-compress', storage, Promise.resolve('s1')).wasRunning).toBe(true);
    tool.sync([job('a')], false);
    expect(new ToolSession('image-compress', storage, Promise.resolve('s1')).wasRunning).toBe(
      false,
    );
  });

  it('does nothing without a session', async () => {
    const tool = new ToolSession('image-compress', storage, Promise.resolve(null));
    expect(await tool.restore()).toEqual([]);
    tool.start([job('a')], false);
    await tool.flushed();
    expect(storage.writes).toEqual([]);
  });
});
