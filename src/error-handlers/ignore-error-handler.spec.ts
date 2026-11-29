import { expect } from 'chai';

import { IgnoreErrorHandler, ignore } from './ignore-error-handler.js';

describe('IgnoreErrorHandler', function () {
  it('should return without throwing', function () {
    const handler = new IgnoreErrorHandler();

    expect(() => handler.handle()).to.not.throw();
  });

  describe('ignore', function () {
    it('should return without throwing', function () {
      expect(() => ignore()).to.not.throw();
    });
  });
});
