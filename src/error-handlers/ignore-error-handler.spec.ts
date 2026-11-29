import { expect } from 'chai';

import { IgnoreErrorHandler, ignore } from './ignore-error-handler.js';

describe('IgnoreErrorHandler', function () {
  it('should return without throwing', function () {
    const handler = new IgnoreErrorHandler();

    expect(() => handler.handle()).to.not.throw();
  });

  describe('ignore', function () {
    it('should return the same IgnoreErrorHandler every call', function () {
      const first = ignore();
      const second = ignore();

      expect(first).to.be.instanceOf(IgnoreErrorHandler);
      expect(second).to.equal(first);
    });
  });
});
