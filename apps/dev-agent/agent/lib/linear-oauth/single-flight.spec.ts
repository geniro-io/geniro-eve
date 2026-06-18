import { describe, expect, it, vi } from 'vitest';

import { createKeyedSingleFlight } from './single-flight.ts';

describe('createKeyedSingleFlight', () => {
  it('runs the factory once for concurrent calls with the same key', async () => {
    const run = createKeyedSingleFlight<number>();
    const factory = vi.fn(async () => 42);

    const [a, b] = await Promise.all([run('k', factory), run('k', factory)]);

    expect(a).toBe(42);
    expect(b).toBe(42);
    expect(factory).toHaveBeenCalledTimes(1);
  });

  it('reuses the cached result for sequential calls with the same key', async () => {
    const run = createKeyedSingleFlight<number>();
    const factory = vi.fn(async () => 7);

    expect(await run('k', factory)).toBe(7);
    expect(await run('k', factory)).toBe(7);
    expect(factory).toHaveBeenCalledTimes(1);
  });

  it('runs the factory per distinct key', async () => {
    const run = createKeyedSingleFlight<string>();
    const factory = vi.fn(async (value: string) => value);

    await run('a', () => factory('a'));
    await run('b', () => factory('b'));

    expect(factory).toHaveBeenCalledTimes(2);
  });

  it('evicts a failed factory so a later call can retry', async () => {
    const run = createKeyedSingleFlight<number>();
    let calls = 0;
    const factory = vi.fn(async () => {
      calls += 1;
      if (calls === 1) {
        throw new Error('boom');
      }
      return 99;
    });

    await expect(run('k', factory)).rejects.toThrow('boom');
    expect(await run('k', factory)).toBe(99);
    expect(factory).toHaveBeenCalledTimes(2);
  });
});
