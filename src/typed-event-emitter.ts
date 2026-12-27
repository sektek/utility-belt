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

/** Type-only property key for declaring a component's event signatures. */
export declare const EMITTED_EVENTS: unique symbol;

/**
 * An EventEmitter3 emitter whose subclasses can specialize their event map.
 * Import EMITTED_EVENTS as a type and declare the map without creating a runtime field.
 * Intersect with the parent map when adding events in a derived class.
 * Listener return values are observed for promise rejections. Rejections are
 * reported asynchronously without delaying emit or subsequent listeners.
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

  private readonly originalListeners = new WeakMap<
    EventEmitter.ListenerFn,
    EventEmitter.ListenerFn
  >();

  override on<E extends keyof WithSharedEvents<this[typeof EMITTED_EVENTS]>>(
    event: E,
    listener: WithSharedEvents<this[typeof EMITTED_EVENTS]>[E],
    context?: unknown,
  ): this;
  override on(
    event: string | symbol,
    listener: EventEmitter.ListenerFn,
    context?: unknown,
  ): this {
    return super.on(event, this.wrapListener(event, listener), context);
  }

  override addListener = this.on;

  override once<E extends keyof WithSharedEvents<this[typeof EMITTED_EVENTS]>>(
    event: E,
    listener: WithSharedEvents<this[typeof EMITTED_EVENTS]>[E],
    context?: unknown,
  ): this;
  override once(
    event: string | symbol,
    listener: EventEmitter.ListenerFn,
    context?: unknown,
  ): this {
    return super.once(event, this.wrapListener(event, listener), context);
  }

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

    const error = toError(thrown);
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

  override removeListener<
    E extends keyof WithSharedEvents<this[typeof EMITTED_EVENTS]>,
  >(
    event: E,
    listener?: WithSharedEvents<this[typeof EMITTED_EVENTS]>[E],
    context?: unknown,
    once?: boolean,
  ): this;
  override removeListener(
    event: string | symbol,
    listener?: EventEmitter.ListenerFn,
    context?: unknown,
    once?: boolean,
  ): this {
    // EventEmitter3 passes the registered wrapper when it removes a once listener.
    const wrapped = listener && this.findWrapper(event, listener);
    return super.removeListener(event, wrapped ?? listener, context, once);
  }

  override off = this.removeListener;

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
  override listeners<
    E extends keyof WithSharedEvents<this[typeof EMITTED_EVENTS]>,
  >(event: E): Array<WithSharedEvents<this[typeof EMITTED_EVENTS]>[E]>;
  override listeners(event: string | symbol): EventEmitter.ListenerFn[] {
    return super
      .listeners(event)
      .map(listener => this.originalListeners.get(listener) ?? listener);
  }

  // Keep identity even when EventEmitter3 removes a once listener before calling it.
  private readonly listenerWrappers = new WeakMap<
    EventEmitter.ListenerFn,
    Map<string | symbol, EventEmitter.ListenerFn>
  >();

  private findWrapper(
    event: string | symbol,
    original: EventEmitter.ListenerFn,
  ): EventEmitter.ListenerFn | undefined {
    return this.listenerWrappers.get(original)?.get(event);
  }

  private wrapListener(
    event: string | symbol,
    listener: EventEmitter.ListenerFn,
  ): EventEmitter.ListenerFn {
    if (typeof listener !== 'function') return listener;

    const existing = this.findWrapper(event, listener);
    if (existing) return existing;

    const invoke = (context: unknown, args: unknown[]) =>
      this.invokeListener(event, listener, context, args);
    const wrapped = function (this: unknown, ...args: unknown[]) {
      invoke(this, args);
    };

    const wrappers = this.listenerWrappers.get(listener) ?? new Map();
    wrappers.set(event, wrapped);
    this.listenerWrappers.set(listener, wrappers);
    this.originalListeners.set(wrapped, listener);
    return wrapped;
  }

  private invokeListener(
    event: string | symbol,
    listener: EventEmitter.ListenerFn,
    context: unknown,
    args: unknown[],
  ): void {
    const result: unknown = listener.apply(context, args);
    if (
      (typeof result === 'object' && result !== null) ||
      typeof result === 'function'
    ) {
      this.observeListenerResult(event, result);
    }
  }

  private async observeListenerResult(
    event: string | symbol,
    result: object,
  ): Promise<void> {
    try {
      await result;
    } catch (error) {
      this.reportEmittedEventError(event, error);
    }
  }

  declare listenerCount: (
    event: keyof WithSharedEvents<this[typeof EMITTED_EVENTS]>,
  ) => number;
}
