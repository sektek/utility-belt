import type { Execution } from './types/execution.js';

/**
 * Shares one pending promise across calls with the same function reference.
 * Reuse the callback to share work. Each new closure starts independent work.
 * Each instance has its own set of pending operations.
 */
export class SingleFlightExecution implements Execution {
  private static readonly shared = new SingleFlightExecution();
  private readonly pending = new WeakMap<() => unknown, Promise<unknown>>();

  /**
   * Runs an operation on the shared execution.
   *
   * @template R - The operation's result type.
   * @param fn - The function identifying the operation.
   * @returns The pending promise shared by static calls for this function.
   */
  static run<R>(fn: () => R | Promise<R>): Promise<Awaited<R>> {
    return SingleFlightExecution.shared.run(fn);
  }

  /**
   * Schedules the operation in a microtask or joins its pending run.
   * After settlement, the next call starts a fresh run.
   *
   * @template R - The operation's result type.
   * @param fn - The function identifying the operation.
   * @returns The same promise for the result or failure for all overlapping calls.
   */
  run<R>(fn: () => R | Promise<R>): Promise<Awaited<R>> {
    const current = this.pending.get(fn);
    if (current) {
      // Each entry holds only the result of its own key function.
      return current as Promise<Awaited<R>>;
    }

    const result = this.invoke(fn);
    this.pending.set(fn, result);
    return result;
  }

  private async invoke<R>(fn: () => R | Promise<R>): Promise<Awaited<R>> {
    // Register the promise before the callback can re-enter run.
    await Promise.resolve();
    try {
      return await fn();
    } finally {
      this.pending.delete(fn);
    }
  }
}
