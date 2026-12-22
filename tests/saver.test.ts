import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Saver, type SaveState } from '../src/lib/saver';

describe('automatic saving', () => {
  let states: SaveState[];
  let saver: Saver;
  beforeEach(() => { vi.useFakeTimers(); states = []; saver = new Saver(500, (s) => states.push(s)); });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  it('turns a burst of changes into one write of the last', async () => {
    const first = vi.fn(async () => {});
    const last = vi.fn(async () => {});
    saver.schedule('p', first);
    saver.schedule('p', last);
    expect(saver.state).toBe('saving');
    await vi.advanceTimersByTimeAsync(500);
    expect(first).not.toHaveBeenCalled();
    expect(last).toHaveBeenCalledTimes(1);
    expect(states[states.length - 1]).toBe('saved');
  });

  it('writes at once on flush, and only once', async () => {
    const write = vi.fn(async () => {});
    saver.schedule('p', write);
    expect(await saver.flush()).toBe(true);
    await vi.advanceTimersByTimeAsync(1000);
    expect(write).toHaveBeenCalledTimes(1);
  });

  it('forgets a cancelled change', async () => {
    const write = vi.fn(async () => {});
    saver.schedule('p', write);
    saver.cancel('p');
    await saver.flush();
    expect(write).not.toHaveBeenCalled();
  });

  it('keeps a failed write, says so, and tries it again', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const write = vi.fn(async () => {}).mockRejectedValueOnce(new Error('QuotaExceededError'));
    saver.schedule('p', write);
    expect(await saver.flush()).toBe(false);
    expect(states[states.length - 1]).toBe('error');
    expect(await saver.flush()).toBe(true);
    expect(write).toHaveBeenCalledTimes(2);
    expect(states[states.length - 1]).toBe('saved');
  });

  it('never runs two writes of the same thing at once', async () => {
    const order: string[] = [];
    let done = () => {};
    saver.schedule('p', () => new Promise<void>((r) => { order.push('old starts'); done = () => { order.push('old ends'); r(); }; }));
    await vi.advanceTimersByTimeAsync(500);
    saver.schedule('p', async () => { order.push('new'); });
    await vi.advanceTimersByTimeAsync(500);
    expect(order).toEqual(['old starts']);
    done();
    await saver.flush();
    expect(order).toEqual(['old starts', 'old ends', 'new']);
  });
});
