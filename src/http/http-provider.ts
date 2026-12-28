import type { Component } from '../types/component.js';
import { getComponent } from '../get-component.js';
import { toError } from '../errors/to-error.js';

import {
  ResponseDeserializerComponent,
  ResponseDeserializerFn,
} from './types/index.js';

import { HttpOperator, HttpOperatorOptions } from './http-operator.js';

/**
 * Performs an HTTP operation for a provider input.
 *
 * @template T - The type of input to the operation.
 * @param arg - The provider input.
 * @returns The received response, synchronously or asynchronously.
 */
export type HttpOperationFn<T = void> = (
  arg: T,
) => Response | PromiseLike<Response>;

/**
 * An HTTP operation supplied as an object.
 *
 * @template T - The type of input to the operation.
 */
export interface HttpOperation<T = void> {
  perform: HttpOperationFn<T>;
}

/**
 * An HTTP operation function or an object with a `perform` method.
 *
 * @template T - The type of input to the operation.
 */
export type HttpOperationComponent<T = void> = Component<
  HttpOperation<T>,
  'perform'
>;

/**
 * Options for the HttpProvider constructor.
 *
 * @template R - The type returned by the provider.
 * @template T - The type of input to the provider.
 */
export type HttpProviderOptions<R, T = void> = HttpOperatorOptions<T> & {
  /** Deserializer for transforming HTTP responses into the desired type R. */
  responseDeserializer?: ResponseDeserializerComponent<R>;
  /** An existing operator to use when no custom HTTP operation is provided. */
  httpOperator?: HttpOperator<T>;
  /**
   * Custom operation for HttpProvider. Takes precedence over `httpOperator`
   * and the operator built from the URL options.
   */
  httpOperation?: HttpOperationComponent<T>;
};

/**
 * Obtains and deserializes a response from a configured HTTP operation.
 *
 * @template R - The type returned by the provider.
 * @template T - The type of input to the provider.
 */
export class HttpProvider<R, T = void> {
  private readonly performRequest: HttpOperationFn<T>;
  #responseDeserializer: ResponseDeserializerFn<R>;

  constructor(opts: HttpProviderOptions<R, T>) {
    if (
      !opts.httpOperation &&
      !opts.httpOperator &&
      !opts.url &&
      !opts.urlProvider
    ) {
      throw new Error(
        'HttpProvider requires either an httpOperation, httpOperator, url, or urlProvider to be provided.',
      );
    }

    this.performRequest = getComponent<
      HttpOperationComponent<T>,
      HttpOperationFn<T>
    >(
      opts.httpOperation ??
        opts.httpOperator ??
        new HttpOperator({
          method: 'GET',
          ...opts,
        }),
      'perform',
    );
    this.#responseDeserializer = getComponent(
      opts.responseDeserializer,
      'deserialize',
      {
        default: (response: Response) => response.json() as Promise<R>,
      },
    );
  }

  /**
   * Runs the configured operation and deserializes its response.
   *
   * @param arg - The input to the HTTP operation.
   * @returns The deserialized resource.
   * @throws {Error} If the operation or deserialization fails, with the original
   * failure as its cause.
   */
  async get(arg: T): Promise<R> {
    const { performRequest } = this;
    try {
      const response = await performRequest(arg);
      return await this.#responseDeserializer(response);
    } catch (error) {
      const errorMessage = toError(error).message;
      throw new Error(`Unable to obtain resource: ${errorMessage}`, {
        cause: error,
      });
    }
  }
}
