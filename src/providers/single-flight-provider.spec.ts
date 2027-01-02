import { expect, use } from 'chai';
import chaiAsPromised from 'chai-as-promised';
import sinon from 'sinon';

import { SingleFlightProvider } from '../index.js';

use(chaiAsPromised);

describe('SingleFlightProvider', function () {
  it('shares a pending lookup and fetches a fresh value after success', async function () {
    const source = {
      calls: 0,
      async get() {
        return ++this.calls;
      },
    };
    const provider = new SingleFlightProvider({ provider: source });
    const first = provider.get();
    expect(provider.get()).to.equal(first);
    expect(await first).to.equal(1);
    expect(await provider.get()).to.equal(2);
  });

  it('shares a rejection and retries on the next lookup', async function () {
    const error = new Error('lookup failed');
    const lookup = sinon
      .stub()
      .onFirstCall()
      .rejects(error)
      .onSecondCall()
      .resolves(42);
    const provider = SingleFlightProvider.wrap(() => lookup());
    const first = provider.get();
    expect(provider.get()).to.equal(first);
    await expect(first).to.be.rejectedWith(error);
    expect(await provider.get()).to.equal(42);
  });

  it('isolates wrappers around the same synchronous function', async function () {
    let calls = 0;
    const lookup = () => ++calls;
    const first = SingleFlightProvider.wrap(lookup);
    const second = SingleFlightProvider.wrap(lookup);
    expect(await Promise.all([first.get(), second.get()])).to.deep.equal([
      1, 2,
    ]);
  });
});
