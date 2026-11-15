import {
  JobContext,
  JobError,
  MediaJob,
  MediaKind,
  ProcessedOutput,
} from '../models/media-job.model';
import { JobQueue, JobQueueConfig } from './job-queue';
import { summarizeJobs } from './job-summary';

interface Pending {
  job: MediaJob;
  context: JobContext;
  resolve(output: ProcessedOutput): void;
  reject(error: unknown): void;
}

function file(name: string, type: string, size = 1000): File {
  return new File([new Uint8Array(size)], name, { type });
}

function flush(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

describe('JobQueue', () => {
  let pending: Pending[];
  let options: string;
  let urls: Set<string>;
  let counter: number;

  beforeEach(() => {
    pending = [];
    options = 'a';
    urls = new Set();
    counter = 0;
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
      const url = `blob:test/${++counter}`;
      urls.add(url);
      return url;
    });
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation((url) => {
      urls.delete(url);
    });
  });

  afterEach(() => vi.restoreAllMocks());

  function createQueue(overrides: Partial<JobQueueConfig> = {}): JobQueue {
    return new JobQueue({
      id: 'test',
      label: 'test',
      route: '/test',
      accepts: ['image', 'video'],
      concurrency: () => ({ image: 2, video: 1 }),
      optionsKey: () => options,
      autoStart: () => false,
      process: (job, context) =>
        new Promise((resolve, reject) => {
          pending.push({ job, context, resolve, reject });
          context.signal.addEventListener('abort', () =>
            reject(new DOMException('aborted', 'AbortError')),
          );
        }),
      ...overrides,
    });
  }

  const output = (size: number): ProcessedOutput => ({
    blob: new Blob([new Uint8Array(size)]),
    fileName: 'out.bin',
  });

  it('accepts supported kinds and reports the rest', () => {
    const queue = createQueue({ accepts: ['image'], maxBytes: { image: 1500 } });
    const result = queue.add([
      file('a.jpg', 'image/jpeg'),
      file('b.mp4', 'video/mp4'),
      file('c.txt', 'text/plain'),
      file('d.png', 'image/png', 2000),
    ]);
    expect(result.added.map((job) => job.file.name)).toEqual(['a.jpg']);
    expect(result.rejected.map((f) => f.name)).toEqual(['b.mp4', 'c.txt']);
    expect(result.tooLarge.map((f) => f.name)).toEqual(['d.png']);
  });

  it('runs jobs with a concurrency limit per kind', async () => {
    const queue = createQueue();
    queue.add([
      file('1.jpg', 'image/jpeg'),
      file('2.jpg', 'image/jpeg'),
      file('3.jpg', 'image/jpeg'),
      file('1.mp4', 'video/mp4'),
      file('2.mp4', 'video/mp4'),
    ]);
    queue.start();
    await flush();
    const running = (kind: MediaKind) => pending.filter((p) => p.job.kind === kind).length;
    expect(running('image')).toBe(2);
    expect(running('video')).toBe(1);

    pending[0]!.resolve(output(400));
    await flush();
    expect(running('image')).toBe(3);
    expect(queue.summary().done).toBe(1);
  });

  it('auto-starts when configured', async () => {
    const queue = createQueue({ autoStart: (kinds) => kinds.has('image') });
    queue.add([file('a.jpg', 'image/jpeg')]);
    await flush();
    expect(queue.running()).toBe(true);
    expect(pending.length).toBe(1);
  });

  it('stores results and summarizes savings', async () => {
    const queue = createQueue();
    queue.add([file('a.jpg', 'image/jpeg', 1000)]);
    queue.start();
    await flush();
    pending[0]!.resolve(output(250));
    await flush();
    const job = queue.jobs()[0]!;
    expect(job.status).toBe('done');
    expect(job.result?.size).toBe(250);
    expect(job.optionsKey).toBe('a');
    expect(queue.summary()).toMatchObject({
      done: 1,
      savedBytes: 750,
      savedRatio: 0.75,
      progress: 1,
    });
    expect(queue.running()).toBe(false);
  });

  it('marks failures with the error key and detail', async () => {
    const queue = createQueue();
    queue.add([file('a.jpg', 'image/jpeg')]);
    queue.start();
    await flush();
    pending[0]!.reject(new JobError('job.error.decode', { x: 1 }, 'detail'));
    await flush();
    expect(queue.jobs()[0]).toMatchObject({
      status: 'error',
      error: 'job.error.decode',
      errorParams: { x: 1 },
      errorDetail: 'detail',
    });
  });

  it('cancels running and queued jobs', async () => {
    const queue = createQueue({ concurrency: () => ({ image: 1 }) });
    queue.add([file('a.jpg', 'image/jpeg'), file('b.jpg', 'image/jpeg')]);
    queue.start();
    await flush();
    queue.cancelAll();
    await flush();
    expect(queue.jobs().map((job) => job.status)).toEqual(['cancelled', 'cancelled']);
  });

  it('retries a failed job and re-processes outdated results', async () => {
    const queue = createQueue();
    queue.add([file('a.jpg', 'image/jpeg'), file('b.jpg', 'image/jpeg')]);
    queue.start();
    await flush();
    pending[0]!.resolve(output(10));
    pending[1]!.reject(new JobError('job.error.encode'));
    await flush();

    options = 'b';
    expect(queue.outdatedCount()).toBe(1);
    const firstResultUrl = queue.jobs()[0]!.result!.url;
    queue.reprocess();
    await flush();
    expect(urls.has(firstResultUrl)).toBe(false);
    expect(queue.jobs().map((job) => job.status)).toEqual(['processing', 'processing']);
  });

  it('revokes every object URL on remove and clear', async () => {
    const queue = createQueue();
    queue.add([file('a.jpg', 'image/jpeg'), file('b.jpg', 'image/jpeg')]);
    queue.setThumbnail(queue.jobs()[0]!.id, new Blob(['t']));
    queue.start();
    await flush();
    pending[0]!.resolve(output(10));
    await flush();
    expect(urls.size).toBe(4); // two sources, one thumbnail, one result

    queue.remove(queue.jobs()[0]!.id);
    expect(urls.size).toBe(1);
    queue.clear();
    expect(urls.size).toBe(0);
    expect(queue.jobs()).toEqual([]);
  });

  it('ignores results of jobs removed while processing', async () => {
    const queue = createQueue();
    queue.add([file('a.jpg', 'image/jpeg')]);
    queue.start();
    await flush();
    const { resolve } = pending[0]!;
    queue.remove(queue.jobs()[0]!.id);
    resolve(output(10));
    await flush();
    expect(urls.size).toBe(0);
  });

  it('throttles tiny progress updates', async () => {
    const queue = createQueue();
    queue.add([file('a.mp4', 'video/mp4')]);
    queue.start();
    await flush();
    const { context } = pending[0]!;
    context.progress(0.5, 'job.stage.encoding');
    const before = queue.jobs();
    context.progress(0.501, 'job.stage.encoding');
    expect(queue.jobs()).toBe(before);
    context.progress(0.6, 'job.stage.encoding');
    expect(queue.jobs()[0]!.progress).toBe(0.6);
  });
});

describe('summarizeJobs', () => {
  it('ignores cancelled jobs in the overall progress', () => {
    const base = {
      file: new File([new Uint8Array(100)], 'x'),
      kind: 'image' as const,
      sourceUrl: '',
      info: {},
    };
    const summary = summarizeJobs([
      { ...base, id: '1', status: 'processing', progress: 0.5 },
      { ...base, id: '2', status: 'cancelled', progress: 0 },
      { ...base, id: '3', status: 'queued', progress: 0 },
    ]);
    expect(summary.progress).toBe(0.25);
    expect(summary.cancelled).toBe(1);
  });
});
