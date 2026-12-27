import { expect, use } from 'chai';
import chaiAsPromised from 'chai-as-promised';

import { ProcessingIterableProvider } from './processing-iterable-provider.js';
import { ignore } from '../error-handlers/index.js';
import { noOp } from '../no-op.js';

use(chaiAsPromised);

async function collect<R>(iterable: AsyncIterable<R>): Promise<R[]> {
  const result: R[] = [];

  for await (const value of iterable) {
    result.push(value);
  }

  return result;
}

const checkTypes: (
  check: (provider: ProcessingIterableProvider<string, number>) => void,
) => void = noOp;

checkTypes(provider => {
  provider.emit('processed', '42', 42);
  provider
    .on('processed', (input, output) => input.toUpperCase() + output.toFixed())
    .values();
  provider
    .on('error', (error, input) => input?.toUpperCase() ?? error.message)
    .values();
  // @ts-expect-error Unknown event name.
  provider.on('procesed', () => {});
  // @ts-expect-error Input must precede output.
  provider.emit('processed', 42, '42');
  // @ts-expect-error The first argument must be an Error.
  provider.emit('error', 'invalid');
  // @ts-expect-error Context must match the input type.
  provider.emit('error', new Error(), 42);
});

describe('ProcessingIterableProvider', function () {
  it('should process values of a sync iterable', async function () {
    const provider = new ProcessingIterableProvider<number>({
      provider: () => [1, 2, 3],
      processor: (input: number) => input * 2,
    });

    expect(await collect(provider.values())).to.deep.equal([2, 4, 6]);
  });

  it('should process values of an async iterable', async function () {
    const provider = new ProcessingIterableProvider<number>({
      provider: async function* () {
        yield 1;
        yield 2;
      },
      processor: (input: number) => input + 10,
    });

    expect(await collect(provider.values())).to.deep.equal([11, 12]);
  });

  it('should process values of a promised iterable', async function () {
    const provider = new ProcessingIterableProvider<number>({
      provider: async () => new Set([4, 5]),
      processor: (input: number) => input * 3,
    });

    expect(await collect(provider.values())).to.deep.equal([12, 15]);
  });

  it('should handle an async processor', async function () {
    const provider = new ProcessingIterableProvider<number, string>({
      provider: () => [1, 2],
      processor: async (input: number) => `v${input}`,
    });

    expect(await collect(provider.values())).to.deep.equal(['v1', 'v2']);
  });

  it('should pass context to the wrapped provider', async function () {
    const provider = new ProcessingIterableProvider<
      number,
      number,
      { count: number }
    >({
      provider: context => Array.from({ length: context.count }, (_, i) => i),
      processor: (input: number) => input + 1,
    });

    expect(await collect(provider.values({ count: 3 }))).to.deep.equal([
      1, 2, 3,
    ]);
  });

  it('should preserve the order of the values', async function () {
    const delays = [30, 1, 10];
    const provider = new ProcessingIterableProvider<number>({
      provider: () => [0, 1, 2],
      processor: (input: number) =>
        new Promise<number>(resolve =>
          setTimeout(() => resolve(input), delays[input]),
        ),
    });

    expect(await collect(provider.values())).to.deep.equal([0, 1, 2]);
  });

  it('should not process anything until values are pulled', async function () {
    const processed: number[] = [];
    let providerCalls = 0;
    const provider = new ProcessingIterableProvider<number>({
      provider: () => {
        providerCalls++;
        return [1, 2, 3];
      },
      processor: (input: number) => {
        processed.push(input);
        return input;
      },
    });

    const iterator = provider.values()[Symbol.asyncIterator]();
    expect(processed).to.deep.equal([]);
    expect(providerCalls).to.equal(0);

    await iterator.next();
    expect(processed).to.deep.equal([1]);

    await iterator.next();
    expect(processed).to.deep.equal([1, 2]);
  });

  it('should stop processing when the consumer stops early', async function () {
    const processed: number[] = [];
    const provider = new ProcessingIterableProvider<number>({
      provider: () => [1, 2, 3, 4],
      processor: (input: number) => {
        processed.push(input);
        return input;
      },
    });

    for await (const value of provider.values()) {
      if (value === 2) {
        break;
      }
    }

    expect(processed).to.deep.equal([1, 2]);
  });

  it('should propagate errors from the wrapped provider', async function () {
    const provider = new ProcessingIterableProvider<number>({
      provider: () => {
        throw new Error('provider failed');
      },
      processor: (input: number) => input,
    });

    await expect(collect(provider.values())).to.be.rejectedWith(
      'provider failed',
    );
  });

  it('should propagate errors from the iterable', async function () {
    const provider = new ProcessingIterableProvider<number>({
      provider: async function* () {
        yield 1;
        throw new Error('iteration failed');
      },
      processor: (input: number) => input,
    });

    await expect(collect(provider.values())).to.be.rejectedWith(
      'iteration failed',
    );
  });

  it('should propagate processor errors and stop iteration', async function () {
    const processed: number[] = [];
    const provider = new ProcessingIterableProvider<number>({
      provider: () => [1, 2, 3],
      processor: (input: number) => {
        processed.push(input);

        if (input === 2) {
          throw new Error('processor failed');
        }

        return input;
      },
    });

    await expect(collect(provider.values())).to.be.rejectedWith(
      'processor failed',
    );
    expect(processed).to.deep.equal([1, 2]);
  });

  it('should yield nothing for an empty iterable', async function () {
    const processed: number[] = [];
    const provider = new ProcessingIterableProvider<number>({
      provider: () => [],
      processor: (input: number) => {
        processed.push(input);
        return input;
      },
    });

    expect(await collect(provider.values())).to.deep.equal([]);
    expect(processed).to.deep.equal([]);
  });

  it('should accept object forms of the provider and processor', async function () {
    const provider = new ProcessingIterableProvider<number, string>({
      provider: { values: () => [1, 2] },
      processor: { process: (input: number) => `n${input}` },
    });

    expect(await collect(provider.values())).to.deep.equal(['n1', 'n2']);
  });

  it('should accept an array as the provider', async function () {
    const provider = new ProcessingIterableProvider<number, string>({
      provider: [1, 2, 3],
      processor: (input: number) => `n${input}`,
    });

    expect(await collect(provider.values())).to.deep.equal(['n1', 'n2', 'n3']);
  });

  it('should accept a set as the provider', async function () {
    const provider = new ProcessingIterableProvider<number, string>({
      provider: new Set([1, 2, 3]),
      processor: (input: number) => `n${input}`,
    });

    expect(await collect(provider.values())).to.deep.equal(['n1', 'n2', 'n3']);
  });

  describe('events', function () {
    it('should accept typed emissions with optional error context', function () {
      const provider = new ProcessingIterableProvider<string, number>({
        provider: () => ['42'],
        processor: input => Number(input),
      });
      const failure = new Error('invalid input');
      const calls: [Error, string?][] = [];

      provider.on('error', (error, value) => calls.push([error, value]));
      provider.emit('error', failure);
      provider.emit('error', failure, 'invalid');

      expect(calls).to.deep.equal([
        [failure, undefined],
        [failure, 'invalid'],
      ]);
    });

    it('should emit processed per consumed value, in order', async function () {
      const provider = new ProcessingIterableProvider<number, string>({
        provider: () => [1, 2],
        processor: (input: number) => `n${input}`,
      });
      const calls: [number, string][] = [];

      provider.on('processed', (input, output) => calls.push([input, output]));

      await collect(provider.values());

      expect(calls).to.deep.equal([
        [1, 'n1'],
        [2, 'n2'],
      ]);
    });

    it('should not emit processed for values never consumed', async function () {
      const provider = new ProcessingIterableProvider<number>({
        provider: () => [1, 2, 3],
        processor: (input: number) => input,
      });
      const inputs: number[] = [];

      provider.on('processed', input => inputs.push(input));

      for await (const value of provider.values()) {
        if (value === 2) {
          break;
        }
      }

      expect(inputs).to.deep.equal([1, 2]);
    });

    it('should not emit processed when the processor throws', async function () {
      const provider = new ProcessingIterableProvider<number>({
        provider: () => [1],
        processor: () => {
          throw new Error('processor failed');
        },
      });
      let emitted = false;

      provider.on('processed', () => (emitted = true));

      await expect(collect(provider.values())).to.be.rejectedWith(
        'processor failed',
      );
      expect(emitted).to.be.false;
    });
  });

  describe('listener failure isolation', function () {
    for (const observer of ['absent', 'passive', 'throwing']) {
      for (const recover of [false, true]) {
        it(`preserves ${recover ? 'recovery' : 'default rejection'} with a(n) ${observer} observer`, async function () {
          const operationError = new Error('operation failed');
          const observerError = new Error('observer failed');
          const handled: [Error, number | undefined][] = [];
          const observed: [Error, number | undefined][] = [];
          const provider = new ProcessingIterableProvider<number>({
            provider: () => [1, 2, 3],
            processor: value => {
              if (value === 2) throw operationError;
              return value * 10;
            },
            errorHandler: recover
              ? (error, item) => {
                  handled.push([error, item]);
                }
              : undefined,
          });
          if (observer !== 'absent') {
            provider.on('error', (error, item) => {
              observed.push([error, item]);
              if (observer === 'throwing') throw observerError;
            });
          }
          provider.on('processed', () => {
            throw observerError;
          });
          if (recover) {
            expect(await collect(provider.values())).to.deep.equal([10, 30]);
            expect(handled).to.have.length(1);
            expect(handled[0]?.[0]).to.equal(operationError);
            expect(handled[0]?.[1]).to.equal(2);
          } else {
            expect(
              await collect(provider.values()).catch((error: unknown) => error),
            ).to.equal(operationError);
          }
          expect(observed).to.have.length(observer === 'absent' ? 0 : 1);
          if (observer !== 'absent') {
            expect(observed[0]?.[0]).to.equal(operationError);
            expect(observed[0]?.[1]).to.equal(2);
          }
        });
      }
    }
  });

  describe('error handling', function () {
    const failOnTwo = (input: number) => {
      if (input === 2) {
        throw new Error('two failed');
      }

      return input * 10;
    };

    it('should emit error then reject by default', async function () {
      const provider = new ProcessingIterableProvider<number>({
        provider: () => [1, 2, 3],
        processor: failOnTwo,
      });
      const calls: [string, number?][] = [];

      provider.on('error', (error, value) =>
        calls.push([error.message, value]),
      );

      await expect(collect(provider.values())).to.be.rejectedWith('two failed');
      expect(calls).to.deep.equal([['two failed', 2]]);
    });

    it('should skip the value and continue when the handler returns', async function () {
      const provider = new ProcessingIterableProvider<number>({
        provider: () => [1, 2, 3],
        processor: failOnTwo,
        errorHandler: ignore,
      });

      expect(await collect(provider.values())).to.deep.equal([10, 30]);
    });

    it('should emit error before calling the handler', async function () {
      const order: string[] = [];
      const provider = new ProcessingIterableProvider<number>({
        provider: () => [2],
        processor: failOnTwo,
        errorHandler: () => {
          order.push('handler');
        },
      });

      provider.on('error', () => order.push('event'));

      await collect(provider.values());

      expect(order).to.deep.equal(['event', 'handler']);
    });

    it('should await an async handler', async function () {
      let done = false;
      const provider = new ProcessingIterableProvider<number>({
        provider: () => [2],
        processor: failOnTwo,
        errorHandler: async () => {
          await new Promise(resolve => setTimeout(resolve, 5));
          done = true;
        },
      });

      await collect(provider.values());

      expect(done).to.be.true;
    });

    it('should emit and handle non-Error throws as Errors', async function () {
      const received: unknown[] = [];
      const provider = new ProcessingIterableProvider<number>({
        provider: () => [1],
        processor: () => {
          throw 'plain string';
        },
        errorHandler: error => {
          received.push(error);
        },
      });

      await collect(provider.values());

      expect(received).to.have.length(1);
      expect(received[0]).to.be.instanceOf(Error);
      expect((received[0] as Error).cause).to.equal('plain string');
    });
  });
});
