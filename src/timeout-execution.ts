import type { Execution } from './types/execution.js';

/** Configuration for {@link TimeoutExecution}. */
export type TimeoutExecutionOptions = {
  /** Maximum wait in milliseconds. Defaults to 10,000. */
  timeoutMs?: number;
};

/**
 * Limits how long callers wait for an operation. Expiry leaves the operation
 * running, and synchronous work can delay the timer until control returns.
 */
export class TimeoutExecution implements Execution {
  readonly #opts: Required<TimeoutExecutionOptions>;

  /**
   * Creates an execution with the supplied settings.
   *
   * @param opts - Overrides for the default settings.
   */
  constructor(opts: TimeoutExecutionOptions = {}) {
    this.#opts = { timeoutMs: opts.timeoutMs ?? 10_000 };
  }

  /**
   * Creates an execution from the defaults.
   *
   * @param opts - Settings to override.
   * @returns A new execution.
   */
  static with(opts: Partial<TimeoutExecutionOptions>): TimeoutExecution {
    return new TimeoutExecution(opts);
  }

  /**
   * Derives a new execution while retaining omitted settings.
   *
   * @param opts - Settings to override.
   * @returns A new execution with the merged settings.
   */
  with(opts: Partial<TimeoutExecutionOptions>): TimeoutExecution {
    return new TimeoutExecution({ ...this.#opts, ...opts });
  }

  /**
   * Runs an operation with a fresh default execution.
   *
   * @template R - The operation's result type.
   * @param fn - The operation to invoke.
   * @returns A promise for the result with a ten-second timeout.
   */
  static run<R>(fn: () => R | Promise<R>): Promise<Awaited<R>> {
    return new TimeoutExecution().run(fn);
  }

  /**
   * Invokes the operation once and waits up to the configured timeout.
   *
   * @template R - The operation's result type.
   * @param fn - The synchronous or asynchronous operation.
   * @returns A promise that resolves with the result or rejects with the
   * operation's error or a timeout error, whichever occurs first.
   */
  async run<R>(fn: () => R | Promise<R>): Promise<Awaited<R>> {
    const { timeoutMs } = this.#opts;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => {
        reject(new Error(`Execution timed out after ${timeoutMs} ms`));
      }, timeoutMs);
    });

    try {
      return await Promise.race([fn(), timeout]);
    } finally {
      clearTimeout(timer);
    }
  }
}
