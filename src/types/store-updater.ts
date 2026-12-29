import type { Component } from './component.js';
import type { ReadonlyStore } from './store.js';

/** A requested replacement or deletion of a stored value. */
export type StoreChange<T> = { type: 'set'; value: T } | { type: 'delete' };

/**
 * Describes what to write given the current value. Returning undefined requests
 * no change. The transition must leave the supplied value untouched and be
 * safe to reevaluate after contention.
 */
export type StoreTransition<T> = (
  current: T | undefined,
) => StoreChange<T> | undefined;

/**
 * Atomically reads a key and applies a transition with respect to other updates
 * to that key. Returns the committed change, or undefined for no change.
 */
export type StoreUpdateFn<T, K = string> = (
  key: K,
  transition: StoreTransition<T>,
) => StoreChange<T> | undefined | PromiseLike<StoreChange<T> | undefined>;

/** A component that applies atomic transitions to stored values. */
export interface StoreUpdater<T, K = string> {
  update: StoreUpdateFn<T, K>;
}

export type StoreUpdaterComponent<T, K = string> = Component<
  StoreUpdater<T, K>,
  'update'
>;

/** A lookup and atomic updater over the same stored keys. */
export type UpdatingStore<T, K = string> = ReadonlyStore<T, K> &
  StoreUpdater<T, K>;
