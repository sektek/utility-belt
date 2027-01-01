import { EventEmitter } from 'eventemitter3';
import { toError } from './errors/to-error.js';

type EventMap = Record<string | symbol, EventEmitter.ListenerFn>;

type SharedEvents = {
  'emittedEvent:error': (error: Error, event: string | symbol) => void;
};

type WithSharedEvents<M extends EventMap> = M & SharedEvents;

type EventKey = string | symbol | number;

function eventName(event: EventKey): string | symbol {
  return typeof event === 'number' ? String(event) : event;
}

/**
 * Observes an emission without depending on the emitter's event map.
 *
 * @param event - The emitted string or symbol. Numeric keys are given as strings.
 * @param args - The original listener arguments in order.
 */
export type AnyEventListener = (
  event: string | symbol,
  ...args: unknown[]
) => void;

type AnyListenerRegistration = {
  listener: AnyEventListener;
  once: boolean;
  called: boolean;
};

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
 * Named and catch-all listeners use EventEmitter3 context semantics. Omitted
 * and falsy registration contexts use this emitter as the receiver. Omitted
 * and falsy removal contexts match listeners registered with any receiver.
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
  private anyEventEmitter?: EventEmitter<{ event: AnyEventListener }, unknown>;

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
   * Observes every emitted event, including diagnostics, after its named listeners.
   *
   * @param listener - Receives the event name followed by the original arguments.
   * @param context - The listener's `this` value. Omitted or falsy values use this emitter.
   * @returns This emitter.
   * @throws {TypeError} If the listener is not a function.
   */
  onAny(listener: AnyEventListener, context?: unknown): this {
    this.anyEventEmitter ??= new EventEmitter();
    this.anyEventEmitter.on(
      'event',
      this.wrapAnyListener(listener, false),
      context || this,
    );
    return this;
  }

  /**
   * Removes matching catch-all registrations made with the original callback.
   *
   * @param listener - The listener passed to `onAny` or `onceAny`.
   * @param context - A truthy value restricts removal to this context. Omitted
   * or falsy values remove every registration of the callback.
   * @returns This emitter.
   */
  offAny(listener: AnyEventListener, context?: unknown): this {
    const emitter = this.anyEventEmitter;
    if (emitter) {
      for (const wrapped of emitter.listeners('event')) {
        if (this.originalListeners.get(wrapped) === listener) {
          emitter.off('event', wrapped, context);
        }
      }
      if (emitter.listenerCount('event') === 0)
        this.anyEventEmitter = undefined;
    }
    return this;
  }

  /**
   * Observes the first event to reach the catch-all listeners.
   *
   * @param listener - Receives the event name followed by the original arguments.
   * @param context - The listener's `this` value. Omitted or falsy values use this emitter.
   * @returns This emitter.
   * @throws {TypeError} If the listener is not a function.
   */
  onceAny(listener: AnyEventListener, context?: unknown): this {
    this.anyEventEmitter ??= new EventEmitter();
    this.anyEventEmitter.once(
      'event',
      this.wrapAnyListener(listener, true),
      context || this,
    );
    return this;
  }

  /**
   * Dispatches named listeners, then catch-all listeners, synchronously.
   * A thrown listener stops its group and is reported through
   * `emittedEvent:error` after both groups have dispatched.
   *
   * @returns Whether either group had listeners when it began dispatch.
   */
  override emit<M extends EventMap, E extends keyof WithSharedEvents<M>>(
    this: { readonly [EMITTED_EVENTS]: M },
    event: E,
    ...args: Parameters<WithSharedEvents<M>[E]>
  ): boolean;
  override emit(event: EventKey, ...args: unknown[]): boolean {
    return this.dispatchEvent(eventName(event), args);
  }

  private dispatchEvent(event: string | symbol, args: unknown[]): boolean {
    let named = true;
    let namedFailure: { thrown: unknown } | undefined;
    try {
      named = super.emit(event, ...args);
    } catch (thrown) {
      namedFailure = { thrown };
    }

    let any = true;
    let anyFailure: { thrown: unknown } | undefined;
    try {
      any = this.anyEventEmitter?.emit('event', event, ...args) ?? false;
    } catch (thrown) {
      anyFailure = { thrown };
    }

    if (namedFailure) this.reportEmittedEventError(event, namedFailure.thrown);
    if (anyFailure) this.reportEmittedEventError(event, anyFailure.thrown);
    return named || any;
  }

  /**
   * Reports a listener failure without throwing back into dispatch.
   *
   * @param event - The original event.
   * @param thrown - The listener failure.
   */
  private reportEmittedEventError(event: EventKey, thrown: unknown): void {
    if (event === 'emittedEvent:error') return;

    const error = toError(thrown);
    const name = eventName(event);
    this.handleEmittedEventError(error, name);

    this.dispatchEvent('emittedEvent:error', [error, name]);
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

  /**
   * Clears the named listeners for the given event. Omitting the event
   * clears all named and catch-all listeners.
   *
   * @param event - The event to clear.
   * @returns This emitter.
   */
  override removeAllListeners(
    event?: keyof WithSharedEvents<this[typeof EMITTED_EVENTS]>,
  ): this;
  override removeAllListeners(event?: string | symbol): this {
    if (event === undefined) this.anyEventEmitter = undefined;
    return super.removeAllListeners(event);
  }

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
    Map<EventKey, EventEmitter.ListenerFn>
  >();

  private findWrapper(
    event: EventKey,
    original: EventEmitter.ListenerFn,
  ): EventEmitter.ListenerFn | undefined {
    return this.listenerWrappers.get(original)?.get(event);
  }

  private wrapListener(
    event: EventKey,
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

  private wrapAnyListener(
    listener: AnyEventListener,
    once: boolean,
  ): AnyEventListener {
    if (typeof listener !== 'function') return listener;

    const registration = { listener, once, called: false };
    const invoke = (context: unknown, args: Parameters<AnyEventListener>) =>
      this.invokeAnyListener(registration, context, args);
    const wrapped: AnyEventListener = function (this: unknown, ...args) {
      invoke(this, args);
    };

    this.originalListeners.set(wrapped, listener);
    return wrapped;
  }

  private invokeAnyListener(
    registration: AnyListenerRegistration,
    context: unknown,
    args: Parameters<AnyEventListener>,
  ): void {
    if (registration.once) {
      // A reentrant emit may have called this listener from another snapshot.
      if (registration.called) return;
      registration.called = true;
      if (this.anyEventEmitter?.listenerCount('event') === 0) {
        this.anyEventEmitter = undefined;
      }
    }
    this.invokeListener(args[0], registration.listener, context, args);
  }

  private invokeListener(
    event: EventKey,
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
    event: EventKey,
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
