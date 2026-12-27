import { expect } from 'chai';

import {
  type ErrorHandlerComponent,
  type ErrorHandlerFn,
  getComponent,
  noOp,
} from '../index.js';

const checkTypes: (check: (handle: ErrorHandlerFn<number>) => void) => void =
  noOp;

checkTypes(handle => {
  handle(new Error());
  // @ts-expect-error The first argument must be an Error.
  handle('failure');
  // @ts-expect-error The context must be a number.
  handle(new Error(), 'invalid');
});

describe('ErrorHandlerComponent', function () {
  it('accepts synchronous and asynchronous handlers with or without results', async function () {
    const seen: string[] = [];
    const record = (error: Error, context?: number) => {
      seen.push(`${error.message} ${context}`);
    };
    const handlers: ErrorHandlerFn<number>[] = [
      record,
      async (error, context) => record(error, context),
      error => error.message.length,
      async (_, context) => context === 42,
    ];

    const results: unknown[] = [];
    for (const handler of handlers) {
      const components: ErrorHandlerComponent<number>[] = [
        handler,
        { handle: handler },
      ];
      for (const component of components) {
        const handle: ErrorHandlerFn<number> = getComponent(
          component,
          'handle',
        );
        results.push(await handle(new Error('failure'), 42));
      }
    }

    expect(seen).to.deep.equal(Array(4).fill('failure 42'));
    expect(results).to.deep.equal([
      undefined,
      undefined,
      undefined,
      undefined,
      7,
      7,
      true,
      true,
    ]);
  });

  it('propagates rejection when the caller awaits the handler', async function () {
    const failure = new Error('handler failed');
    const handle: ErrorHandlerFn = async error => {
      expect(error).to.be.instanceOf(Error);
      throw failure;
    };

    await expect(handle(new Error())).to.be.rejectedWith(failure);
  });
});
