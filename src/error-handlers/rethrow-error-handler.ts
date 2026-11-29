import { ErrorHandler } from '../types/error-handler.js';
import { toError } from '../errors/to-error.js';

/**
 * An error handler function that throws the error it is given, wrapped by
 * {@link toError} when it is not already an `Error`. It is the default for
 * components that accept an `errorHandler`, keeping errors fatal unless the
 * caller opts into something else. Use it directly, as in
 * `errorHandler: rethrow`.
 *
 * @param error - The error, or anything else that was thrown, to throw.
 * @throws {Error} Always throws `error`, or an `Error` wrapping it.
 */
export function rethrow(error: unknown): never {
  throw toError(error);
}

/**
 * An {@link ErrorHandler} that throws the error it is given, wrapped by
 * {@link toError} when it is not already an `Error`.
 *
 * @template T - The type of the context passed along with the error.
 */
export class RethrowErrorHandler<T = void> implements ErrorHandler<T> {
  /**
   * @param error - The error, or anything else that was thrown, to throw.
   * @throws {Error} Always throws `error`, or an `Error` wrapping it.
   */
  handle(error: unknown): void {
    rethrow(error);
  }
}
