import { ErrorHandler } from '../types/error-handler.js';

/**
 * An {@link ErrorHandler} that does nothing with the error it is given. Use it
 * to let a component skip errors and carry on.
 *
 * @template T - The type of the context passed along with the error.
 */
export class IgnoreErrorHandler<T = void> implements ErrorHandler<T> {
  /** Ignores the error. */
  handle(): void {}
}

const IGNORE_ERROR_HANDLER = new IgnoreErrorHandler<never>();

/**
 * Returns the shared {@link IgnoreErrorHandler}, for use as
 * `errorHandler: ignore()`.
 *
 * @template T - The type of the context passed along with the error.
 * @returns The shared handler instance.
 */
export function ignore<T = void>(): IgnoreErrorHandler<T> {
  return IGNORE_ERROR_HANDLER as IgnoreErrorHandler<T>;
}
