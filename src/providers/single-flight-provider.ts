import type {
  Provider,
  ProviderComponent,
  ProviderFn,
} from '../types/index.js';
import { SingleFlightExecution } from '../single-flight-execution.js';
import { getComponent } from '../get-component.js';

/**
 * Options for {@link SingleFlightProvider}.
 *
 * @template T - The value supplied by the wrapped provider.
 */
export type SingleFlightProviderOptions<T> = {
  /** The function or object that supplies each fresh value. */
  provider: ProviderComponent<T>;
};

/**
 * Shares a pending lookup across overlapping calls to the same provider.
 * After success or failure, the next call starts a fresh lookup.
 *
 * @template T - The value supplied by the wrapped provider.
 */
export class SingleFlightProvider<T> implements Provider<T> {
  private readonly execution = new SingleFlightExecution();
  private readonly provider: ProviderFn<T>;

  constructor(opts: SingleFlightProviderOptions<T>) {
    this.provider = getComponent(opts.provider, 'get');
  }

  /**
   * Creates an independent wrapper around a provider.
   *
   * @template T - The value supplied by the provider.
   * @param provider - The function or object to wrap.
   * @returns A provider that shares pending lookups.
   */
  static wrap<T>(provider: ProviderComponent<T>): SingleFlightProvider<T> {
    return new SingleFlightProvider({ provider });
  }

  /**
   * Starts or joins a lookup.
   *
   * @returns The pending promise shared by all overlapping callers.
   */
  get(): Promise<T> {
    return this.execution.run(() => Promise.resolve(this.provider()));
  }
}

/**
 * Creates a {@link SingleFlightProvider} around a provider component.
 *
 * @template T - The value supplied by the provider.
 * @param provider - The function or object to wrap.
 * @returns An independent wrapper that shares pending lookups.
 */
export const singleFlight = <T>(
  provider: ProviderComponent<T>,
): SingleFlightProvider<T> => SingleFlightProvider.wrap(provider);
