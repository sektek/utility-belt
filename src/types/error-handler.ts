import { Component } from './component.js';

/**
 * Handles an error with optional context. Callers can await completion without
 * assuming a particular result type.
 *
 * @template T - Context supplied with the error.
 */
export type ErrorHandlerFn<T = void> = (
  error: Error,
  context?: T,
) => unknown | void | PromiseLike<unknown | void>;

export interface ErrorHandler<T = void> {
  handle: ErrorHandlerFn<T>;
}

export type ErrorHandlerComponent<T = void> = Component<
  ErrorHandler<T>,
  'handle'
>;
