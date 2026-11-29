import { expect } from 'chai';

import { RethrowErrorHandler, rethrow } from './rethrow-error-handler.js';

describe('RethrowErrorHandler', function () {
  it('should throw the error it is given', function () {
    const error = new Error('boom');
    let thrown: unknown;

    try {
      new RethrowErrorHandler().handle(error);
    } catch (err) {
      thrown = err;
    }

    expect(thrown).to.equal(error);
  });

  describe('rethrow', function () {
    it('should return the same RethrowErrorHandler every call', function () {
      const first = rethrow();
      const second = rethrow();

      expect(first).to.be.instanceOf(RethrowErrorHandler);
      expect(second).to.equal(first);
    });
  });
});
