import { Component } from './component.js';

/**
 * Executes a function with additional behavior provided by a feature.
 *
 * A feature may augment, control, or conditionally perform the execution
 * of the supplied function using the provided context.
 *
 * @template T - The per-call context type. Defaults to `void` for features that need no context.
 * @template R - The result type inferred from the supplied function.
 * @param fn - The operation to run. It may return a value or a promise.
 * @param context - The context supplied to the feature for this call.
 * @returns A promise for the awaited result of the operation.
 */
export type FeatureFn<T = void> = <R>(
  fn: () => R | Promise<R>,
  context: T,
) => Promise<Awaited<R>>;

/**
 * Wraps an operation with behavior such as observability, transactions, or durability.
 *
 * @template T - The context supplied to each call to `run`. Defaults to `void`.
 */
export interface Feature<T = void> {
  /** Applies the feature to the supplied operation and context. */
  run: FeatureFn<T>;
}

/**
 * A {@link Feature} object or a standalone {@link FeatureFn}.
 *
 * @template T - The context supplied when running the feature. Defaults to `void`.
 */
export type FeatureComponent<T = void> = Component<Feature<T>, 'run'>;
