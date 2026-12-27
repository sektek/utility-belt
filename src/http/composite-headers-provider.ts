import { HeadersInit } from 'undici-types';

import {
  HeadersProvider,
  HeadersProviderComponent,
  HeadersProviderFn,
} from './types/index.js';
import { getComponent } from '../get-component.js';

/** Options for the CompositeHeadersProvider constructor. */
export type CompositeHeadersProviderOptions<T = void> = {
  /** The headers providers to compose. */
  providers: HeadersProviderComponent<T> | HeadersProviderComponent<T>[];
};

/**
 * A HeadersProvider that composes multiple HeadersProviders into one.
 *
 * @template T The type of the argument passed to the headers providers.
 */
export class CompositeHeadersProvider<T = void> implements HeadersProvider<T> {
  #providers: HeadersProviderFn<T>[];

  constructor(opts: CompositeHeadersProviderOptions<T>) {
    this.#providers = [opts.providers]
      .flat()
      .map(provider => getComponent(provider, 'get'));
  }

  async get(arg: T): Promise<Headers> {
    const headers = new Headers();

    await Promise.all(
      this.#providers.map(provider =>
        this.mergeFromProvider(headers, provider, arg),
      ),
    );

    return headers;
  }

  private async mergeFromProvider(
    headers: Headers,
    provider: HeadersProviderFn<T>,
    arg: T,
  ): Promise<void> {
    const providerHeaders = await provider(arg);
    if (providerHeaders) {
      mergeHeaders(headers, providerHeaders);
    }
  }
}

function mergeHeaders(headers: Headers, providerHeaders: HeadersInit): void {
  if (providerHeaders instanceof Headers) {
    providerHeaders.forEach((value, name) => headers.set(name, value));
    return;
  }

  if (Array.isArray(providerHeaders)) {
    providerHeaders.forEach(([name, value]) => headers.set(name, value));
    return;
  }

  for (const [name, value] of Object.entries(providerHeaders)) {
    if (Array.isArray(value)) {
      value.forEach(entry => headers.append(name, entry));
    } else {
      headers.set(name, value);
    }
  }
}
