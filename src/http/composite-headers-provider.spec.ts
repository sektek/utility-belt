import { expect, use } from 'chai';
import chaiAsPromised from 'chai-as-promised';

import { CompositeHeadersProvider } from './composite-headers-provider.js';

use(chaiAsPromised);

describe('CompositeHeadersProvider', function () {
  it('should return the headers from both providers', async function () {
    const provider1 = () => ({ 'Content-Type': 'application/json' });
    const provider2 = () => ({ Authorization: 'Bearer token' });
    const compositeProvider = new CompositeHeadersProvider({
      providers: [provider1, provider2],
    });

    const headers = await compositeProvider.get({});

    expect(headers.get('Content-Type')).to.equal('application/json');
    expect(headers.get('Authorization')).to.equal('Bearer token');
  });

  it('should handle headers provided as Headers objects', async function () {
    const provider1 = () => new Headers({ 'Content-Type': 'application/json' });
    const provider2 = () => new Headers({ Authorization: 'Bearer token' });
    const compositeProvider = new CompositeHeadersProvider({
      providers: [provider1, provider2],
    });

    const headers = await compositeProvider.get({});

    expect(headers.get('Content-Type')).to.equal('application/json');
    expect(headers.get('Authorization')).to.equal('Bearer token');
  });

  it('should handle headers provided as arrays of tuples', async function () {
    const provider1 = () => [['Content-Type', 'application/json']];
    const provider2 = () => [['Authorization', 'Bearer token']];
    const compositeProvider = new CompositeHeadersProvider({
      providers: [provider1, provider2],
    });

    const headers = await compositeProvider.get({});

    expect(headers.get('Content-Type')).to.equal('application/json');
    expect(headers.get('Authorization')).to.equal('Bearer token');
  });

  it('appends repeated record values and sets repeated tuple values', async function () {
    const composite = new CompositeHeadersProvider({
      providers: [
        () => ({ 'X-Record': ['first', 'second'] }),
        () => [
          ['X-Tuple', 'first'],
          ['X-Tuple', 'second'],
        ],
      ],
    });

    const headers = await composite.get();

    expect(headers.get('X-Record')).to.equal('first, second');
    expect(headers.get('X-Tuple')).to.equal('second');
  });

  it('starts providers concurrently and propagates the original rejection', async function () {
    const failure = new Error('headers unavailable');
    const calls: string[] = [];
    const composite = new CompositeHeadersProvider({
      providers: [
        async () => {
          calls.push('first');
          throw failure;
        },
        () => {
          calls.push('second');
          return undefined;
        },
      ],
    });

    const result = composite.get();
    expect(calls).to.deep.equal(['first', 'second']);
    await expect(result).to.be.rejectedWith(failure);
  });

  it('should handle providers that return undefined', async function () {
    const provider1 = () => ({ 'Content-Type': 'application/json' });
    const provider2 = () => undefined;
    const compositeProvider = new CompositeHeadersProvider({
      providers: [provider1, provider2],
    });

    const headers = await compositeProvider.get({});

    expect(headers.get('Content-Type')).to.equal('application/json');
  });
});
