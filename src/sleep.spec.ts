import { expect } from 'chai';
import sinon from 'sinon';

import { sleep } from './sleep.js';

describe('sleep', function () {
  it('should resolve after the specified duration', async function () {
    const start = Date.now();
    await sleep(50);
    expect(Date.now() - start).to.be.greaterThanOrEqual(50);
  });

  it('should resolve immediately when given 0ms', async function () {
    const start = Date.now();
    await sleep(0);
    expect(Date.now() - start).to.be.lessThan(50);
  });

  it('should resolve early when cancelled', async function () {
    const start = Date.now();
    const nap = sleep(60_000);
    nap.cancel();
    await nap;
    expect(Date.now() - start).to.be.lessThan(500);
  });

  it('should be safe to cancel multiple times', async function () {
    const start = Date.now();
    const nap = sleep(60_000);
    nap.cancel();
    nap.cancel();
    await nap;
    expect(Date.now() - start).to.be.lessThan(500);
  });

  describe('timer cleanup', function () {
    for (const cancelEarly of [true, false]) {
      it(`leaves no timer after ${cancelEarly ? 'cancellation' : 'expiry'}`, async function () {
        const clock = sinon.useFakeTimers({
          toFake: ['setTimeout', 'clearTimeout'],
        });
        try {
          const nap = sleep(100);
          expect(clock.countTimers()).to.equal(1);

          if (cancelEarly) {
            nap.cancel();
          } else {
            await clock.tickAsync(100);
          }
          await nap;
          nap.cancel();
          expect(clock.countTimers()).to.equal(0);
        } finally {
          clock.restore();
        }
      });
    }
  });
});
