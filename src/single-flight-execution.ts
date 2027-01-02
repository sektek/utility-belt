import type { Execution } from './types/execution.js';

/**
 * Shares one pending promise across all calls on an instance, including
 * calls with fresh inline functions. Use a separate instance for each
 * logical operation and keep its result type consistent across calls.
 * Sharing is local to the instance within one runtime.
 */
export class SingleFlightExecution implements Execution {
  private pending?: Promise<unknown>;

  /**
   * Schedules the first callback in a microtask. Overlapping calls receive
   * its promise and their callbacks are skipped.
   * After settlement, the next call starts a fresh run.
   *
   * @template R - The operation's result type.
   * @param fn - The operation to start if the instance is idle.
   * @returns The same promise for the result or failure for all overlapping calls.
   */
  run<R>(fn: () => R | Promise<R>): Promise<Awaited<R>> {
    if (!this.pending) {
      this.pending = this.invoke(fn);
    }
    return this.pending as Promise<Awaited<R>>;
  }

  private async invoke<R>(fn: () => R | Promise<R>): Promise<Awaited<R>> {
    // Register the promise before the callback can re-enter run.
    await Promise.resolve();
    try {
      return await fn();
    } finally {
      this.pending = undefined;
    }
  }
}
