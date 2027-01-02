import type { Execution } from './types/execution.js';

/**
 * Shares one pending promise across all calls on an instance, including
 * calls with fresh inline functions. Use a separate instance for each
 * logical operation and keep its result type consistent across calls.
 * Sharing is local to the instance within one runtime.
 */
export class SingleFlightExecution implements Execution {
  private static readonly executions = new WeakMap<
    () => unknown,
    SingleFlightExecution
  >();
  private pending?: Promise<unknown>;

  /**
   * Shares static calls by function reference. Use an instance for inline callbacks.
   *
   * @template R - The operation's result type.
   * @param fn - The function identifying the operation.
   * @returns The pending promise shared by static calls for this function.
   */
  static run<R>(fn: () => R | Promise<R>): Promise<Awaited<R>> {
    let execution = SingleFlightExecution.executions.get(fn);
    if (!execution) {
      execution = new SingleFlightExecution();
      SingleFlightExecution.executions.set(fn, execution);
    }
    return execution.run(fn);
  }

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
