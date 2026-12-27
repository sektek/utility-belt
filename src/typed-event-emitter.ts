import { EventEmitter } from 'eventemitter3';
import { toError } from './errors/to-error.js';

type EventMap = Record<string | symbol, EventEmitter.ListenerFn>;

type SharedEvents = {
  'emittedEvent:error': (error: Error, event: string | symbol) => void;
};

type WithSharedEvents<M extends EventMap> = M & SharedEvents;

/** Receives a listener failure and the event that triggered it. */
export type EmittedEventErrorHandler = (
  error: Error,
  event: string | symbol,
) => unknown;

type Subscribe<M extends EventMap, Self> = <E extends keyof M>(
  event: E,
  listener: M[E],
  context?: unknown,
) => Self;

type Unsubscribe<M extends EventMap, Self> = <E extends keyof M>(
  event: E,
  listener?: M[E],
  context?: unknown,
  once?: boolean,
) => Self;

/** Type-only property key for declaring a component's event signatures. */
export declare const EMITTED_EVENTS: unique symbol;

/**
 * An EventEmitter3 emitter whose subclasses can specialize their event map.
 * Import EMITTED_EVENTS as a type and declare the map without creating a runtime field.
 * Intersect with the parent map when adding events in a derived class.
 *
 * @example
 * ```ts
 * class Counter extends TypedEventEmitter {
 *   declare readonly [EMITTED_EVENTS]: { changed: (value: number) => void };
 * }
 * ```
 */
export abstract class TypedEventEmitter extends EventEmitter {
  declare readonly [EMITTED_EVENTS]: EventMap;

  /** Optional callback for listener failures, called before the diagnostic event. */
  emittedEventErrorHandler?: EmittedEventErrorHandler;

  declare on: Subscribe<WithSharedEvents<this[typeof EMITTED_EVENTS]>, this>;
  declare once: Subscribe<WithSharedEvents<this[typeof EMITTED_EVENTS]>, this>;
  declare addListener: Subscribe<
    WithSharedEvents<this[typeof EMITTED_EVENTS]>,
    this
  >;

  /**
   * Dispatches synchronously. A thrown listener stops the current dispatch
   * and is reported through `emittedEvent:error`.
   */
  override emit<M extends EventMap, E extends keyof WithSharedEvents<M>>(
    this: { readonly [EMITTED_EVENTS]: M },
    event: E,
    ...args: Parameters<WithSharedEvents<M>[E]>
  ): boolean;
  override emit(event: string | symbol, ...args: unknown[]): boolean {
    try {
      return super.emit(event, ...args);
    } catch (thrown) {
      this.reportEmittedEventError(event, thrown);
      return true;
    }
  }

  /**
   * Reports a listener failure without throwing back into dispatch.
   *
   * @param event - The original event.
   * @param thrown - The listener failure.
   */
  private reportEmittedEventError(
    event: string | symbol,
    thrown: unknown,
  ): void {
    if (event === 'emittedEvent:error') return;

    let error: Error;
    try {
      error = toError(thrown);
    } catch {
      error = new Error('Event listener threw', { cause: thrown });
    }

    this.handleEmittedEventError(error, event);

    try {
      super.emit('emittedEvent:error', error, event);
    } catch {
      // A failing diagnostic listener cannot report its own failure.
    }
  }

  private async handleEmittedEventError(
    error: Error,
    event: string | symbol,
  ): Promise<void> {
    try {
      await this.emittedEventErrorHandler?.(error, event);
    } catch {
      // Reporting cannot interrupt the original dispatch.
    }
  }

  declare off: Unsubscribe<WithSharedEvents<this[typeof EMITTED_EVENTS]>, this>;
  declare removeListener: Unsubscribe<
    WithSharedEvents<this[typeof EMITTED_EVENTS]>,
    this
  >;
  declare removeAllListeners: (
    event?: keyof WithSharedEvents<this[typeof EMITTED_EVENTS]>,
  ) => this;

  /**
   * Lists registered event names, including the shared `emittedEvent:error`.
   * Use the inferred return type to include diagnostics, or filter out that
   * event to recover a list limited to the subclass event names.
   */
  declare eventNames: () => Array<
    keyof WithSharedEvents<this[typeof EMITTED_EVENTS]> & (string | symbol)
  >;
  declare listeners: <
    E extends keyof WithSharedEvents<this[typeof EMITTED_EVENTS]>,
  >(
    event: E,
  ) => Array<WithSharedEvents<this[typeof EMITTED_EVENTS]>[E]>;
  declare listenerCount: (
    event: keyof WithSharedEvents<this[typeof EMITTED_EVENTS]>,
  ) => number;
}
