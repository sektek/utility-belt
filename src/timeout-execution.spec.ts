import { expect, use } from 'chai';
import chaiAsPromised from 'chai-as-promised';
import sinon from 'sinon';

import { TimeoutExecution } from './index.js';

use(chaiAsPromised);

describe('TimeoutExecution', function () {
  let clock: sinon.SinonFakeTimers;

  beforeEach(function () {
    clock = sinon.useFakeTimers();
  });

  afterEach(function () {
    clock.restore();
  });

  it('uses ten seconds for both default entry points', async function () {
    for (const execution of [TimeoutExecution, new TimeoutExecution()]) {
      const result = expect(
        execution.run(() => new Promise<never>(() => {})),
      ).to.be.rejectedWith('Execution timed out after 10000 ms');
      await clock.tickAsync(9999);
      expect(clock.countTimers()).to.equal(1);
      await clock.tickAsync(1);
      await result;
    }
  });

  it('merges overrides into independent executions', async function () {
    const base = TimeoutExecution.with({ timeoutMs: 50 });
    const copy = base.with({});
    const short = base.with({ timeoutMs: 10 });
    expect(copy).to.not.equal(base);
    const work = () =>
      new Promise<string>(resolve => setTimeout(() => resolve('done'), 30));
    const results = Promise.all([base.run(work), copy.run(work)]);
    const failure = expect(short.run(work)).to.be.rejectedWith(
      'timed out after 10 ms',
    );
    await clock.tickAsync(10);
    await failure;
    await clock.tickAsync(20);
    expect(await results).to.deep.equal(['done', 'done']);
    expect(clock.countTimers()).to.equal(0);
  });

  it('returns synchronous results and clears the timer', async function () {
    const fn = sinon.stub().returns(42);
    expect(await new TimeoutExecution({ timeoutMs: 5 }).run(fn)).to.equal(42);
    expect(fn.calledOnce).to.equal(true);
    expect(clock.countTimers()).to.equal(0);
  });

  it('propagates thrown errors and rejections and clears each timer', async function () {
    const error = new Error('failed');
    const execution = new TimeoutExecution();
    await expect(
      execution.run(() => {
        throw error;
      }),
    ).to.be.rejectedWith(error);
    await expect(execution.run(() => Promise.reject(error))).to.be.rejectedWith(
      error,
    );
    expect(clock.countTimers()).to.equal(0);
  });
});
