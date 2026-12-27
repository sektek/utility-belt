import { EventEmitter } from 'eventemitter3';

type EventMap = Record<string | symbol, EventEmitter.ListenerFn>;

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

  declare on: Subscribe<this[typeof EMITTED_EVENTS], this>;
  declare once: Subscribe<this[typeof EMITTED_EVENTS], this>;
  declare addListener: Subscribe<this[typeof EMITTED_EVENTS], this>;

  declare emit: <M extends EventMap, E extends keyof M>(
    this: { readonly [EMITTED_EVENTS]: M },
    event: E,
    ...args: Parameters<M[E]>
  ) => boolean;

  declare off: Unsubscribe<this[typeof EMITTED_EVENTS], this>;
  declare removeListener: Unsubscribe<this[typeof EMITTED_EVENTS], this>;
  declare removeAllListeners: (
    event?: keyof this[typeof EMITTED_EVENTS],
  ) => this;

  declare eventNames: () => Array<
    keyof this[typeof EMITTED_EVENTS] & (string | symbol)
  >;
  declare listeners: <E extends keyof this[typeof EMITTED_EVENTS]>(
    event: E,
  ) => Array<this[typeof EMITTED_EVENTS][E]>;
  declare listenerCount: (event: keyof this[typeof EMITTED_EVENTS]) => number;
}
