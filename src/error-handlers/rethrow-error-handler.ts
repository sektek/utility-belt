import { ErrorHandler } from '../types/error-handler.js';

/**
 * An {@link ErrorHandler} that throws the error it is given. It is the default
 * for components that accept an `errorHandler`, keeping errors fatal unless
 * the caller opts into something else.
 *
 * @template T - The type of the context passed along with the error.
 */
export class RethrowErrorHandler<T = void> implements ErrorHandler<T> {
  /**
   * @param error - The error to throw.
   * @throws {Error} Always throws `error`.
   */
  handle(error: Error): void {
    throw error;
  }
}

const RETHROW_ERROR_HANDLER = new RethrowErrorHandler<never>();

/**
 * Returns the shared {@link RethrowErrorHandler}, for use as
 * `errorHandler: rethrow()`.
 *
 * @template T - The type of the context passed along with the error.
 * @returns The shared handler instance.
 */
export function rethrow<T = void>(): RethrowErrorHandler<T> {
  return RETHROW_ERROR_HANDLER as RethrowErrorHandler<T>;
}
