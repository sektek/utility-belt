import { ErrorHandler } from '../types/error-handler.js';

/**
 * An error handler function that does nothing with the error it is given. Use
 * it directly to let a component skip errors and carry on, as in
 * `errorHandler: ignore`.
 */
export function ignore(): void {}

/**
 * An {@link ErrorHandler} that does nothing with the error it is given.
 *
 * @template T - The type of the context passed along with the error.
 */
export class IgnoreErrorHandler<T = void> implements ErrorHandler<T> {
  /** Ignores the error. */
  handle(): void {
    ignore();
  }
}
