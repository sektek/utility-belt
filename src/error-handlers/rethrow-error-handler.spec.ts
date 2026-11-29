import { expect } from 'chai';

import { RethrowErrorHandler, rethrow } from './rethrow-error-handler.js';

function catchThrown(fn: () => void): unknown {
  try {
    fn();
  } catch (err) {
    return err;
  }

  return undefined;
}

describe('RethrowErrorHandler', function () {
  it('should throw the error it is given', function () {
    const error = new Error('boom');

    expect(catchThrown(() => new RethrowErrorHandler().handle(error))).to.equal(
      error,
    );
  });

  it('should wrap a non-Error in an Error', function () {
    const thrown = catchThrown(() => new RethrowErrorHandler().handle('boom'));

    expect(thrown).to.be.instanceOf(Error);
    expect((thrown as Error).cause).to.equal('boom');
  });

  describe('rethrow', function () {
    it('should throw the error it is given', function () {
      const error = new Error('boom');

      expect(catchThrown(() => rethrow(error))).to.equal(error);
    });

    it('should wrap a non-Error in an Error', function () {
      const thrown = catchThrown(() => rethrow('boom'));

      expect(thrown).to.be.instanceOf(Error);
      expect((thrown as Error).message).to.equal('boom');
      expect((thrown as Error).cause).to.equal('boom');
    });
  });
});
