import {
  type EMITTED_EVENTS,
  TypedEventEmitter,
} from '../typed-event-emitter.js';
import { PredicateComponent, PredicateFn } from '../types/predicate.js';
import { ProviderComponent, ProviderFn } from '../types/provider.js';
import { EventEmittingService } from '../types/event-emitting-service.js';
import { OptionalProvider } from '../types/optional-provider.js';
import { getComponent } from '../get-component.js';

/**
 * Options for a {@link FilteringProvider}. Exactly one of `predicate` or
 * `predicateProvider` must be given.
 *
 * @template R - The type of the value provided by the wrapped provider.
 * @template T - The type of the context used by the wrapped provider and the
 *   predicate provider.
 */
export type FilteringProviderOptions<R, T = void> = {
  /** The Provider whose value is filtered. */
  provider: ProviderComponent<R, T>;
} & (
  | {
      /** The Predicate the value must satisfy to be provided. */
      predicate: PredicateComponent<R>;
      predicateProvider?: never;
    }
  | {
      predicate?: never;
      /**
       * A Provider of the Predicate to apply. It is called with the context
       * once per `get()` call.
       */
      predicateProvider: ProviderComponent<PredicateComponent<R>, T>;
    }
);

/**
 * Events emitted by a {@link FilteringProvider}.
 *
 * @template R - The type of the value being filtered.
 */
export type FilteringProviderEvents<R> = {
  /** Emitted with the value when it satisfies the predicate. */
  accepted: (value: R) => void;
  /** Emitted with the value when it does not satisfy the predicate. */
  rejected: (value: R) => void;
};

/**
 * A FilteringProvider combines a Provider with a Predicate. The wrapped
 * provider's value is returned if it satisfies the Predicate, otherwise
 * `undefined` is returned. The Predicate is either fixed or provided per call
 * from the context. Emits `accepted` or `rejected` with the value tested.
 *
 * @template R - The type of the value provided by the wrapped provider.
 * @template T - The type of the context used by the wrapped provider and the
 *   predicate provider.
 */
export class FilteringProvider<R, T = void>
  extends TypedEventEmitter
  implements
    OptionalProvider<R, T>,
    EventEmittingService<FilteringProviderEvents<R>>
{
  declare readonly [EMITTED_EVENTS]: FilteringProviderEvents<R>;

  #provider: ProviderFn<R, T>;
  #resolvePredicate: (context: T) => PredicateFn<R> | Promise<PredicateFn<R>>;

  /**
   * @param opts - The wrapped provider and the predicate or predicate provider.
   *
   * @throws {Error} If neither or both of `predicate` and `predicateProvider`
   *   are given.
   */
  constructor(opts: FilteringProviderOptions<R, T>) {
    super();

    this.#provider = getComponent(opts.provider, 'get');

    if (opts.predicate !== undefined && opts.predicateProvider !== undefined) {
      throw new Error('Only one of predicate or predicateProvider is allowed');
    }

    if (opts.predicate !== undefined) {
      const predicate: PredicateFn<R> = getComponent(opts.predicate, 'test');
      this.#resolvePredicate = () => predicate;
    } else if (opts.predicateProvider !== undefined) {
      const predicateProvider: ProviderFn<
        PredicateComponent<R>,
        T
      > = getComponent(opts.predicateProvider, 'get');
      this.#resolvePredicate = async context => {
        const predicate: PredicateFn<R> = getComponent(
          await predicateProvider(context),
          'test',
        );

        return predicate;
      };
    } else {
      throw new Error('Either predicate or predicateProvider is required');
    }
  }

  /**
   * Provides the wrapped provider's value if it satisfies the predicate.
   * Errors from the provider, the predicate provider or the predicate reject
   * the call and no event is emitted.
   *
   * @param context - The context passed to the wrapped provider and the
   *   predicate provider.
   * @returns The value if accepted, otherwise `undefined`.
   */
  async get(context: T): Promise<R | undefined> {
    const predicate = await this.#resolvePredicate(context);
    const value = await this.#provider(context);

    if (await predicate(value)) {
      this.emit('accepted', value);

      return value;
    }

    this.emit('rejected', value);

    return undefined;
  }
}
