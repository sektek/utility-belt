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
    it('should throw the error it is given', function () {
      const error = new Error('boom');
      let thrown: unknown;

      try {
        rethrow(error);
      } catch (err) {
        thrown = err;
      }

      expect(thrown).to.equal(error);
    });
  });
});
