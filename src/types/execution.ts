import { Feature, FeatureComponent, FeatureFn } from './feature.js';

/** The function form of an {@link Execution}. */
export type ExecutionFn = FeatureFn<void>;

/**
 * A {@link Feature} for applying policies such as timeouts or retries to an operation.
 * Callers supply the operation without per-call context.
 */
export interface Execution extends Feature<void> {}

/** An {@link Execution} object or a standalone {@link ExecutionFn}. */
export type ExecutionComponent = FeatureComponent<void>;
