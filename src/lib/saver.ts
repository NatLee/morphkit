/** `saved`: everything is on disk · `saving`: a change waits or is being written · `error`: the last write failed. */
export type SaveState = 'saved' | 'saving' | 'error';

type Write = () => Promise<void>;

/**
 * Automatic saving. Each thing that changes (the project record, one file) has a key; a burst of
 * changes to it becomes one write, `delay` ms after the last. `flush` writes everything at once —
 * before leaving the workspace, and when the browser hides or closes the page. A failed write (the
 * disk allowance is used up) is kept and tried again by the next change or `flush`.
 */
export class Saver {
  private waiting = new Map<string, { timer: number; write: Write }>();
  private running = new Map<string, Promise<void>>();
  private failed = new Map<string, Write>();

  constructor(private readonly delay: number, private readonly onState: (s: SaveState) => void) {}

  get state(): SaveState {
    if (this.waiting.size || this.running.size) return 'saving';
    return this.failed.size ? 'error' : 'saved';
  }

  schedule(key: string, write: Write): void {
    window.clearTimeout(this.waiting.get(key)?.timer);
    this.failed.delete(key); // this write is newer than the one that failed
    this.waiting.set(key, { write, timer: window.setTimeout(() => this.start(key), this.delay) });
    this.onState(this.state);
  }

  /** Forget a change that must not be written any more (its project was deleted). */
  cancel(key: string): void {
    window.clearTimeout(this.waiting.get(key)?.timer);
    this.waiting.delete(key);
    this.failed.delete(key);
    this.onState(this.state);
  }

  /** Write everything now, failed writes included; true = all of it is on disk. */
  async flush(): Promise<boolean> {
    for (const [key, write] of this.failed) if (!this.waiting.has(key)) this.waiting.set(key, { write, timer: 0 });
    this.failed.clear();
    for (const key of [...this.waiting.keys()]) this.start(key);
    while (this.running.size) await Promise.all(this.running.values());
    return !this.failed.size;
  }

  private start(key: string): void {
    const job = this.waiting.get(key);
    if (!job) return;
    window.clearTimeout(job.timer);
    this.waiting.delete(key);
    // two writes of the same thing never overlap: the older one could land last
    const before = this.running.get(key);
    const run = (before ? before.then(job.write) : job.write())
      .catch((e: unknown) => {
        console.error(`Saving failed: ${key}`, e);
        if (!this.waiting.has(key)) this.failed.set(key, job.write);
      })
      .then(() => {
        if (this.running.get(key) === run) this.running.delete(key);
        this.onState(this.state);
      });
    this.running.set(key, run);
    this.onState(this.state);
  }
}
