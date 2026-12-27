import { expect, use } from 'chai';
import chaiAsPromised from 'chai-as-promised';

import {
  FilteringIterableProvider,
  FilteringIterableProviderOptions,
} from './filtering-iterable-provider.js';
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

const isEven = (value: number) => value % 2 === 0;

const checkTypes: (
  check: (emitter: FilteringIterableProvider<number, string>) => void,
) => void = noOp;

checkTypes(emitter => {
  emitter
    .on('accepted', value => value.toFixed())
    .on('rejected', value => value.toFixed());
  emitter.on('error', (error, item) => item?.toFixed() ?? error.message);
  emitter.emit('error', new Error());
  // @ts-expect-error The error must precede the item.
  emitter.emit('error', 42, new Error());
  // @ts-expect-error Only the tested item can be emitted.
  emitter.emit('rejected', 'lookup');
});

describe('FilteringIterableProvider', function () {
  describe('with a predicate', function () {
    it('should only provide passing values of a sync iterable', async function () {
      const provider = new FilteringIterableProvider<number>({
        provider: () => [1, 2, 3, 4],
        predicate: isEven,
      });

      expect(await collect(provider.values())).to.deep.equal([2, 4]);
    });

    it('should only provide passing values of an async iterable', async function () {
      const provider = new FilteringIterableProvider<number>({
        provider: async function* () {
          yield 1;
          yield 2;
          yield 4;
        },
        predicate: isEven,
      });

      expect(await collect(provider.values())).to.deep.equal([2, 4]);
    });

    it('should only provide passing values of a promised iterable', async function () {
      const provider = new FilteringIterableProvider<number>({
        provider: async () => new Set([5, 6, 8]),
        predicate: isEven,
      });

      expect(await collect(provider.values())).to.deep.equal([6, 8]);
    });

    it('should handle an async predicate', async function () {
      const provider = new FilteringIterableProvider<number>({
        provider: () => [1, 2, 3, 4],
        predicate: async (value: number) => value > 2,
      });

      expect(await collect(provider.values())).to.deep.equal([3, 4]);
    });

    it('should accept a predicate object', async function () {
      const provider = new FilteringIterableProvider<number>({
        provider: { values: () => [1, 2, 3, 4] },
        predicate: { test: isEven },
      });

      expect(await collect(provider.values())).to.deep.equal([2, 4]);
    });

    it('should pass context to the wrapped provider', async function () {
      const provider = new FilteringIterableProvider<number, { count: number }>(
        {
          provider: context =>
            Array.from({ length: context.count }, (_, i) => i),
          predicate: isEven,
        },
      );

      expect(await collect(provider.values({ count: 5 }))).to.deep.equal([
        0, 2, 4,
      ]);
    });

    it('should preserve the order of the values', async function () {
      const delays = [30, 1, 10];
      const provider = new FilteringIterableProvider<number>({
        provider: () => [0, 1, 2],
        predicate: (value: number) =>
          new Promise<boolean>(resolve =>
            setTimeout(() => resolve(true), delays[value]),
          ),
      });

      expect(await collect(provider.values())).to.deep.equal([0, 1, 2]);
    });

    it('should provide nothing when no value passes', async function () {
      const provider = new FilteringIterableProvider<number>({
        provider: () => [1, 3, 5],
        predicate: isEven,
      });

      expect(await collect(provider.values())).to.deep.equal([]);
    });

    it('should provide nothing for an empty source', async function () {
      const provider = new FilteringIterableProvider<number>({
        provider: () => [],
        predicate: isEven,
      });

      expect(await collect(provider.values())).to.deep.equal([]);
    });

    it('should provide everything when all values pass', async function () {
      const provider = new FilteringIterableProvider<number>({
        provider: () => [1, 2, 3],
        predicate: () => true,
      });

      expect(await collect(provider.values())).to.deep.equal([1, 2, 3]);
    });

    it('should be lazy', async function () {
      const tested: number[] = [];
      const provider = new FilteringIterableProvider<number>({
        provider: () => [1, 2, 3, 4],
        predicate: (value: number) => {
          tested.push(value);
          return isEven(value);
        },
      });

      const iterator = provider.values()[Symbol.asyncIterator]();
      expect(tested).to.deep.equal([]);

      const first = await iterator.next();
      expect(first.value).to.equal(2);
      expect(tested).to.deep.equal([1, 2]);

      await iterator.return?.();
      expect(tested).to.deep.equal([1, 2]);
    });

    it('should stop testing when the consumer stops early', async function () {
      const tested: number[] = [];
      const provider = new FilteringIterableProvider<number>({
        provider: () => [2, 4, 6, 8],
        predicate: (value: number) => {
          tested.push(value);
          return true;
        },
      });

      for await (const value of provider.values()) {
        if (value === 4) {
          break;
        }
      }

      expect(tested).to.deep.equal([2, 4]);
    });

    it('should propagate provider errors', async function () {
      const provider = new FilteringIterableProvider<number>({
        provider: () => {
          throw new Error('provider failed');
        },
        predicate: isEven,
      });

      await expect(collect(provider.values())).to.be.rejectedWith(
        'provider failed',
      );
    });

    it('should propagate predicate errors and stop', async function () {
      const tested: number[] = [];
      const provider = new FilteringIterableProvider<number>({
        provider: () => [1, 2, 3],
        predicate: (value: number) => {
          tested.push(value);
          if (value === 2) {
            throw new Error('predicate failed');
          }

          return true;
        },
      });

      await expect(collect(provider.values())).to.be.rejectedWith(
        'predicate failed',
      );
      expect(tested).to.deep.equal([1, 2]);
    });
  });

  describe('with a predicate provider', function () {
    type Context = { min: number };

    const minProvider = (context: Context) => (value: number) =>
      value >= context.min;

    it('should apply the predicate for the context', async function () {
      const provider = new FilteringIterableProvider<number, Context>({
        provider: () => [1, 2, 3, 4],
        predicateProvider: minProvider,
      });

      expect(await collect(provider.values({ min: 3 }))).to.deep.equal([3, 4]);
      expect(await collect(provider.values({ min: 2 }))).to.deep.equal([
        2, 3, 4,
      ]);
    });

    it('should pass the context to the predicate provider', async function () {
      const contexts: Context[] = [];
      const provider = new FilteringIterableProvider<number, Context>({
        provider: () => [1, 2],
        predicateProvider: (context: Context) => {
          contexts.push(context);
          return () => true;
        },
      });
      const context = { min: 1 };

      await collect(provider.values(context));

      expect(contexts).to.deep.equal([context]);
      expect(contexts[0]).to.equal(context);
    });

    it('should pass the context to the wrapped provider', async function () {
      const contexts: Context[] = [];
      const provider = new FilteringIterableProvider<number, Context>({
        provider: context => {
          contexts.push(context);
          return [1];
        },
        predicateProvider: minProvider,
      });
      const context = { min: 0 };

      await collect(provider.values(context));

      expect(contexts[0]).to.equal(context);
    });

    it('should handle an async predicate provider', async function () {
      const provider = new FilteringIterableProvider<number, Context>({
        provider: () => [1, 2, 3, 4],
        predicateProvider: async (context: Context) => ({
          test: async (value: number) => value >= context.min,
        }),
      });

      expect(await collect(provider.values({ min: 3 }))).to.deep.equal([3, 4]);
    });

    it('should accept a predicate provider object', async function () {
      const provider = new FilteringIterableProvider<number, Context>({
        provider: () => [1, 2, 3, 4],
        predicateProvider: { get: minProvider },
      });

      expect(await collect(provider.values({ min: 4 }))).to.deep.equal([4]);
    });

    it('resolves one bound predicate per traversal and reuses it for every item', async function () {
      const contexts: number[] = [];
      const provider = new FilteringIterableProvider<number, Context>({
        provider: () => [1, 2, 3, 4],
        predicateProvider: ({ min }) => {
          contexts.push(min);
          return {
            min,
            test(value: number) {
              return value >= this.min;
            },
          };
        },
      });

      expect(await collect(provider.values({ min: 3 }))).to.deep.equal([3, 4]);
      expect(await collect(provider.values({ min: 4 }))).to.deep.equal([4]);
      expect(contexts).to.deep.equal([3, 4]);
    });

    it('should propagate predicate provider errors', async function () {
      const provider = new FilteringIterableProvider<number, Context>({
        provider: () => [1],
        predicateProvider: () => {
          throw new Error('predicate provider failed');
        },
      });

      await expect(collect(provider.values({ min: 0 }))).to.be.rejectedWith(
        'predicate provider failed',
      );
    });

    it('should propagate errors of the provided predicate', async function () {
      const provider = new FilteringIterableProvider<number, Context>({
        provider: () => [1],
        predicateProvider: () => () => {
          throw new Error('predicate failed');
        },
      });

      await expect(collect(provider.values({ min: 0 }))).to.be.rejectedWith(
        'predicate failed',
      );
    });
  });

  describe('constructor', function () {
    it('should throw when neither predicate nor predicateProvider is given', function () {
      const opts = {
        provider: () => [1],
      } as unknown as FilteringIterableProviderOptions<number>;

      expect(() => new FilteringIterableProvider<number>(opts)).to.throw(
        'predicate',
      );
    });

    it('should throw when both predicate and predicateProvider are given', function () {
      const opts = {
        provider: () => [1],
        predicate: () => true,
        predicateProvider: () => () => true,
      } as unknown as FilteringIterableProviderOptions<number>;

      expect(() => new FilteringIterableProvider<number>(opts)).to.throw(
        'Only one',
      );
    });
  });

  describe('events', function () {
    it('should emit accepted or rejected for each tested value', async function () {
      const provider = new FilteringIterableProvider<number>({
        provider: () => [1, 2, 3, 4],
        predicate: (value: number) => value % 2 === 0,
      });
      const events: [string, number][] = [];

      provider.on('accepted', value => events.push(['accepted', value]));
      provider.on('rejected', value => events.push(['rejected', value]));

      await collect(provider.values());

      expect(events).to.deep.equal([
        ['rejected', 1],
        ['accepted', 2],
        ['rejected', 3],
        ['accepted', 4],
      ]);
    });

    it('should not emit when the predicate throws', async function () {
      const provider = new FilteringIterableProvider<number>({
        provider: () => [1],
        predicate: () => {
          throw new Error('predicate failed');
        },
      });
      let emitted = false;

      provider.on('accepted', () => (emitted = true));
      provider.on('rejected', () => (emitted = true));

      await expect(collect(provider.values())).to.be.rejectedWith(
        'predicate failed',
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
          const provider = new FilteringIterableProvider<number>({
            provider: () => [1, 2, 3],
            predicate: value => {
              if (value === 2) throw operationError;
              return true;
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

          if (recover) {
            expect(await collect(provider.values())).to.deep.equal([1, 3]);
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
    const throwOnTwo = (value: number) => {
      if (value === 2) {
        throw new Error('two failed');
      }

      return value % 2 === 1;
    };

    it('should emit error then reject by default', async function () {
      const provider = new FilteringIterableProvider<number>({
        provider: () => [1, 2, 3],
        predicate: throwOnTwo,
      });
      const calls: [string, number?][] = [];

      provider.on('error', (error, value) =>
        calls.push([error.message, value]),
      );

      await expect(collect(provider.values())).to.be.rejectedWith('two failed');
      expect(calls).to.deep.equal([['two failed', 2]]);
    });

    it('should skip the value and continue when the handler returns', async function () {
      const handled: [string, number | undefined][] = [];
      const events: string[] = [];
      const provider = new FilteringIterableProvider<number>({
        provider: () => [1, 2, 3],
        predicate: throwOnTwo,
        errorHandler: (error, value) => {
          handled.push([error.message, value]);
        },
      });

      provider.on('accepted', value => events.push(`accepted ${value}`));
      provider.on('rejected', value => events.push(`rejected ${value}`));

      expect(await collect(provider.values())).to.deep.equal([1, 3]);
      expect(handled).to.deep.equal([['two failed', 2]]);
      expect(events).to.deep.equal(['accepted 1', 'accepted 3']);
    });

    it('should emit error before calling the handler', async function () {
      const order: string[] = [];
      const provider = new FilteringIterableProvider<number>({
        provider: () => [2],
        predicate: throwOnTwo,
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
      const provider = new FilteringIterableProvider<number>({
        provider: () => [2],
        predicate: throwOnTwo,
        errorHandler: async () => {
          await new Promise(resolve => setTimeout(resolve, 5));
          done = true;
        },
      });

      await collect(provider.values());

      expect(done).to.be.true;
    });

    it('should apply the handler with predicateProvider too', async function () {
      const provider = new FilteringIterableProvider<number, { min: number }>({
        provider: () => [1, 2, 3],
        predicateProvider: () => throwOnTwo,
        errorHandler: ignore,
      });

      expect(await collect(provider.values({ min: 0 }))).to.deep.equal([1, 3]);
    });

    it('should emit and handle non-Error throws as Errors', async function () {
      const received: unknown[] = [];
      const provider = new FilteringIterableProvider<number>({
        provider: () => [1],
        predicate: () => {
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
