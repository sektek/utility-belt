import { expect, use } from 'chai';
import chaiAsPromised from 'chai-as-promised';
import sinon from 'sinon';

import { SingleFlightExecution } from './index.js';

use(chaiAsPromised);

describe('SingleFlightExecution', function () {
  it('joins pending work and runs again after success', async function () {
    const execution = new SingleFlightExecution();
    let finish!: (value: number) => void;
    const work = sinon.stub().returns(
      new Promise<number>(resolve => {
        finish = resolve;
      }),
    );
    const first = execution.run(work);
    await Promise.resolve();
    const second = execution.run(() => work());
    expect(second).to.equal(first);
    expect(work.calledOnce).to.equal(true);
    finish(42);
    expect(await Promise.all([first, second])).to.deep.equal([42, 42]);
    await execution.run(work);
    expect(work.calledTwice).to.equal(true);
  });

  it('shares a rejection and allows a retry', async function () {
    const execution = new SingleFlightExecution();
    const error = new Error('failed');
    const work = sinon
      .stub()
      .onFirstCall()
      .rejects(error)
      .onSecondCall()
      .resolves(7);
    const first = execution.run(work);
    expect(execution.run(() => 99)).to.equal(first);
    await expect(first).to.be.rejectedWith(error);
    expect(await execution.run(work)).to.equal(7);
  });

  it('shares synchronous throws across static calls and releases the entry', async function () {
    const error = new Error('failed');
    const work = sinon
      .stub()
      .onFirstCall()
      .throws(error)
      .onSecondCall()
      .returns(3);
    const first = SingleFlightExecution.run(work);
    expect(SingleFlightExecution.run(work)).to.equal(first);
    await expect(first).to.be.rejectedWith(error);
    expect(await SingleFlightExecution.run(work)).to.equal(3);
  });

  it('shares inline calls per instance and isolates static callbacks', async function () {
    const execution = new SingleFlightExecution();
    let calls = 0;
    const work = () => ++calls;
    const results = await Promise.all([
      execution.run(work),
      execution.run(() => ++calls),
      new SingleFlightExecution().run(work),
      SingleFlightExecution.run(work),
      SingleFlightExecution.run(() => 'other'),
    ]);
    expect(results).to.deep.equal([1, 1, 2, 3, 'other']);
  });

  it('registers the promise before the callback can re-enter', async function () {
    const execution = new SingleFlightExecution();
    let nested: Promise<number> | undefined;
    const work = (): number => {
      nested = execution.run(work);
      return 42;
    };
    const first = execution.run(work);
    expect(await first).to.equal(42);
    expect(nested).to.equal(first);
  });
});
