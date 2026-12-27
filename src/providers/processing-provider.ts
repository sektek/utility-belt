import {
  type EMITTED_EVENTS,
  TypedEventEmitter,
} from '../typed-event-emitter.js';
import { ProcessorComponent, ProcessorFn } from '../types/processor.js';
import { Provider, ProviderComponent, ProviderFn } from '../types/provider.js';
import { EventEmittingService } from '../types/event-emitting-service.js';
import { getComponent } from '../get-component.js';

export type ProcessingProviderOptions<I, O = I, T = void> = {
  provider: ProviderComponent<I, T>;
  processor: ProcessorComponent<I, O>;
};

/** Events emitted by a {@link ProcessingProvider}. */
export type ProcessingProviderEvents<I, O = I> = {
  /** Emitted after the processor resolves, with the input and its output. */
  processed: (input: I, output: O) => void;
};

/**
 * A ProcessingProvider combines a Provider whose return value is run through a Processor
 * before being returned. Useful for transforming or enriching data before use.
 * Emits `processed` with the input and output each time a value is processed.
 *
 * @template I - The type of the input value provided by the Provider.
 * @template O - The type of the output value after processing.
 * @template T - The type of the context used by the Provider.
 */
export class ProcessingProvider<I, O = I, T = void>
  extends TypedEventEmitter
  implements
    Provider<O, T>,
    EventEmittingService<ProcessingProviderEvents<I, O>>
{
  declare readonly [EMITTED_EVENTS]: ProcessingProviderEvents<I, O>;

  #provider: ProviderFn<I, T>;
  #processor: ProcessorFn<I, O>;

  constructor(opts: ProcessingProviderOptions<I, O, T>) {
    super();

    this.#provider = getComponent(opts.provider, 'get');
    this.#processor = getComponent(opts.processor, 'process');
  }

  async get(context: T): Promise<O> {
    const input = await this.#provider(context);
    const output = await this.#processor(input);

    this.emit('processed', input, output);

    return output;
  }
}
