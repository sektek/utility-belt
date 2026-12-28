import type { Component } from '../../types/component.js';

/** Sends an HTTP request using the Fetch API signature. */
export type HttpClientFn = typeof fetch;

/** An HTTP client supplied as an object with a Fetch API method. */
export interface HttpClient {
  fetch: HttpClientFn;
}

/** An HTTP client function or an object with a `fetch` method. */
export type HttpClientComponent = Component<HttpClient, 'fetch'>;
