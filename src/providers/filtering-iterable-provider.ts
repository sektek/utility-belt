import {
  type EMITTED_EVENTS,
  TypedEventEmitter,
} from '../typed-event-emitter.js';
import {
  ErrorHandlerComponent,
  ErrorHandlerFn,
} from '../types/error-handler.js';
import {
  IterableProvider,
  IterableProviderComponent,
  IterableProviderFn,
} from '../types/iterable-provider.js';
import { PredicateComponent, PredicateFn } from '../types/predicate.js';
import { ProviderComponent, ProviderFn } from '../types/provider.js';
import { EventEmittingService } from '../types/event-emitting-service.js';
import { getComponent } from '../get-component.js';
import { rethrow } from '../error-handlers/rethrow-error-handler.js';
import { toError } from '../errors/to-error.js';

/**
 * Options for a {@link FilteringIterableProvider}. Exactly one of `predicate`
 * or `predicateProvider` must be given.
 *
 * @template R - The type of the values provided by the wrapped provider.
 * @template T - The type of the context used by the wrapped provider and the
 *   predicate provider.
 */
export type FilteringIterableProviderOptions<R, T = void> = {
  /** The IterableProvider whose values are filtered. */
  provider: IterableProviderComponent<R, T>;
  /**
   * Called with the error and the tested value when the predicate throws,
   * after `error` is emitted. If it returns, the value is skipped, neither
   * accepted nor rejected, and iteration continues. Defaults to rethrowing
   * the error.
   */
  errorHandler?: ErrorHandlerComponent<R>;
} & (
  | {
      /** The Predicate every value must satisfy to be provided. */
      predicate: PredicateComponent<R>;
      predicateProvider?: never;
    }
  | {
      predicate?: never;
      /**
       * A Provider of the Predicate to apply. It is called with the context
       * once per `values()` call.
       */
      predicateProvider: ProviderComponent<PredicateComponent<R>, T>;
    }
);

/**
 * Events emitted by a {@link FilteringIterableProvider}.
 *
 * @template R - The type of the values being filtered.
 */
export type FilteringIterableProviderEvents<R> = {
  /** Emitted with each value that satisfies the predicate. */
  accepted: (value: R) => void;
  /** Emitted with each value that does not satisfy the predicate. */
  rejected: (value: R) => void;
  /** Emitted when the predicate throws for a value, before the handler runs. */
  error: ErrorHandlerFn<R>;
};

/**
 * A FilteringIterableProvider combines an IterableProvider with a Predicate.
 * Only the values of the wrapped provider's iterable that satisfy the
 * Predicate are provided. Values are tested lazily and in order. The
 * Predicate is either fixed or provided per call from the context. Emits
 * `accepted` or `rejected` with each value tested. When the Predicate throws,
 * `error` is emitted with the error and the tested value, then the
 * `errorHandler` is called.
 *
 * @template R - The type of the values provided by the wrapped provider.
 * @template T - The type of the context used by the wrapped provider and the
 *   predicate provider.
 */
export class FilteringIterableProvider<R, T = void>
  extends TypedEventEmitter
  implements
    IterableProvider<R, T>,
    EventEmittingService<FilteringIterableProviderEvents<R>>
{
  declare readonly [EMITTED_EVENTS]: FilteringIterableProviderEvents<R>;

  #provider: IterableProviderFn<R, T>;
  #errorHandler: ErrorHandlerFn<R>;
  #resolvePredicate: (context: T) => PredicateFn<R> | Promise<PredicateFn<R>>;

  /**
   * @param opts - The wrapped provider and the predicate or predicate provider.
   *
   * @throws {Error} If neither or both of `predicate` and `predicateProvider`
   *   are given.
   */
  constructor(opts: FilteringIterableProviderOptions<R, T>) {
    super();

    this.#provider = getComponent(opts.provider, 'values');
    this.#errorHandler = getComponent(opts.errorHandler ?? rethrow, 'handle');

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
   * Provides the values of the wrapped provider that satisfy the predicate.
   * Nothing is requested from the wrapped provider or tested until the
   * returned iterable is consumed. The predicate is resolved once per call.
   * Errors from the provider or the predicate provider reject the iteration
   * and end it. An error from the predicate is emitted as `error` and passed
   * to the `errorHandler`: if the handler throws, the iteration rejects and
   * ends; if it returns, the value is skipped.
   *
   * @param context - The context passed to the wrapped provider and the
   *   predicate provider.
   * @yields {Awaited<R>} The values that pass the predicate, in order.
   */
  async *values(context: T): AsyncGenerator<Awaited<R>, void, undefined> {
    const predicate = await this.#resolvePredicate(context);
    const iterable = await this.#provider(context);

    for await (const value of iterable) {
      let accepted: boolean;

      try {
        accepted = await predicate(value);
      } catch (thrown) {
        const error = toError(thrown);

        this.emit('error', error, value);
        await this.#errorHandler(error, value);

        continue;
      }

      if (accepted) {
        this.emit('accepted', value);

        yield value;
      } else {
        this.emit('rejected', value);
      }
    }
  }
}
