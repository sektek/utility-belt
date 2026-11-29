import { ErrorHandler } from '../types/error-handler.js';

/**
 * An error handler function that throws the error it is given. It is the
 * default for components that accept an `errorHandler`, keeping errors fatal
 * unless the caller opts into something else. Use it directly, as in
 * `errorHandler: rethrow`.
 *
 * @param error - The error to throw.
 * @throws {Error} Always throws `error`.
 */
export function rethrow(error: Error): never {
  throw error;
}

/**
 * An {@link ErrorHandler} that throws the error it is given.
 *
 * @template T - The type of the context passed along with the error.
 */
export class RethrowErrorHandler<T = void> implements ErrorHandler<T> {
  /**
   * @param error - The error to throw.
   * @throws {Error} Always throws `error`.
   */
  handle(error: Error): void {
    rethrow(error);
  }
}
