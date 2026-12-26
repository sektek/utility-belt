import { EventEmitter } from 'eventemitter3';

import {
  ErrorHandlerComponent,
  ErrorHandlerFn,
} from '../types/error-handler.js';
import {
  IterableProvider,
  IterableProviderComponent,
  IterableProviderFn,
} from '../types/iterable-provider.js';
import { ProcessorComponent, ProcessorFn } from '../types/processor.js';
import { EventEmittingService } from '../types/event-emitting-service.js';
import { getComponent } from '../get-component.js';
import { rethrow } from '../error-handlers/rethrow-error-handler.js';
import { toError } from '../errors/to-error.js';

/**
 * Options for a {@link ProcessingIterableProvider}.
 *
 * @template I - The type of the values provided by the wrapped provider.
 * @template O - The type of the values after processing.
 * @template T - The type of the context used by the wrapped provider.
 */
export type ProcessingIterableProviderOptions<I, O = I, T = void> = {
  /** The IterableProvider whose values are processed. */
  provider: IterableProviderComponent<I, T>;
  /** The Processor applied to each value provided. */
  processor: ProcessorComponent<I, O>;
  /**
   * Called with the error and the failing value when the processor throws,
   * after `error` is emitted. If it returns, the value is skipped and
   * iteration continues. Defaults to rethrowing the error.
   */
  errorHandler?: ErrorHandlerComponent<I>;
};

/** Events emitted by a {@link ProcessingIterableProvider}. */
export type ProcessingIterableProviderEvents<I, O = I> = {
  /** Emitted after each value is processed, with the input and its output. */
  processed: (input: I, output: O) => void;
  /** Emitted when the processor throws for a value, before the handler runs. */
  error: ErrorHandlerFn<I>;
};

/**
 * A ProcessingIterableProvider combines an IterableProvider with a Processor.
 * Each value of the wrapped provider's iterable is run through the Processor
 * as it is consumed. Values are processed lazily and in order. Emits
 * `processed` with the input and output for each value processed. When the
 * Processor throws, `error` is emitted with the error and the failing value,
 * then the `errorHandler` is called.
 *
 * @template I - The type of the values provided by the wrapped provider.
 * @template O - The type of the values after processing.
 * @template T - The type of the context used by the wrapped provider.
 */
export class ProcessingIterableProvider<I, O = I, T = void>
  extends EventEmitter<ProcessingIterableProviderEvents<I, O>>
  implements
    IterableProvider<O, T>,
    EventEmittingService<ProcessingIterableProviderEvents<I, O>>
{
  declare on: (<E extends keyof ProcessingIterableProviderEvents<I, O>>(
    event: E,
    listener: ProcessingIterableProviderEvents<I, O>[E],
    context?: unknown,
  ) => this) &
    (<E extends keyof ProcessingIterableProviderEvents<I, O>>(
      event: E,
      listener: EventEmitter.EventListener<
        ProcessingIterableProviderEvents<I, O>,
        E
      >,
      context?: unknown,
    ) => this);

  declare emit: EventEmittingService<
    ProcessingIterableProviderEvents<I, O>
  >['emit'] &
    EventEmitter<ProcessingIterableProviderEvents<I, O>>['emit'];

  #provider: IterableProviderFn<I, T>;
  #processor: ProcessorFn<I, O>;
  #errorHandler: ErrorHandlerFn<I>;

  constructor(opts: ProcessingIterableProviderOptions<I, O, T>) {
    super();

    this.#provider = getComponent(opts.provider, 'values');
    this.#processor = getComponent(opts.processor, 'process');
    this.#errorHandler = getComponent(opts.errorHandler ?? rethrow, 'handle');
  }

  /**
   * Provides the processed values of the wrapped provider. Nothing is
   * requested from the wrapped provider or processed until the returned
   * iterable is consumed. Errors from the provider reject the iteration and
   * end it. An error from the processor is emitted as `error` and passed to
   * the `errorHandler`: if the handler throws, the iteration rejects and ends;
   * if it returns, the value is skipped.
   *
   * @param context - The context passed to the wrapped provider.
   * @yields {Awaited<O>} The processed values, in order.
   */
  async *values(context: T): AsyncGenerator<Awaited<O>, void, undefined> {
    const iterable = await this.#provider(context);

    for await (const value of iterable) {
      let output: Awaited<O>;

      try {
        output = await this.#processor(value);
      } catch (thrown) {
        const error = toError(thrown);

        this.emit('error', error, value);
        await this.#errorHandler(error, value);

        continue;
      }

      this.emit('processed', value, output);

      yield output;
    }
  }
}
