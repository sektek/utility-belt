import { expect, use } from 'chai';
import chaiAsPromised from 'chai-as-promised';

import {
  FilteringProvider,
  FilteringProviderOptions,
} from './filtering-provider.js';
import { noOp } from '../no-op.js';

use(chaiAsPromised);

const checkTypes: (
  check: (emitter: FilteringProvider<number, string>) => void,
) => void = noOp;

checkTypes(emitter => {
  emitter
    .on('accepted', value => value.toFixed())
    .on('rejected', value => value.toFixed());
  // @ts-expect-error The accepted value is a number, not the context.
  emitter.emit('accepted', 'lookup');
  // @ts-expect-error The rejected value is a number, not the context.
  emitter.emit('rejected', 'lookup');
});

describe('FilteringProvider', function () {
  it('should return the value when the predicate accepts it', async function () {
    const provider = new FilteringProvider<number>({
      provider: () => 4,
      predicate: (value: number) => value % 2 === 0,
    });

    await expect(provider.get()).to.eventually.equal(4);
  });

  it('should return undefined when the predicate rejects the value', async function () {
    const provider = new FilteringProvider<number>({
      provider: () => 3,
      predicate: (value: number) => value % 2 === 0,
    });

    await expect(provider.get()).to.eventually.be.undefined;
  });

  it('resolves one bound predicate per call and emits the outcome', async function () {
    const contexts: number[] = [];
    const accepted: number[] = [];
    const rejected: number[] = [];
    const provider = new FilteringProvider<number, number>({
      provider: () => 5,
      predicateProvider: min => {
        contexts.push(min);
        return {
          min,
          test(value: number) {
            return value >= this.min;
          },
        };
      },
    });
    provider.on('accepted', value => accepted.push(value));
    provider.on('rejected', value => rejected.push(value));

    await expect(provider.get(5)).to.eventually.equal(5);
    await expect(provider.get(6)).to.eventually.be.undefined;

    expect(contexts).to.deep.equal([5, 6]);
    expect(accepted).to.deep.equal([5]);
    expect(rejected).to.deep.equal([5]);
  });

  it('propagates the predicate provider rejection without emitting an outcome', async function () {
    const failure = new Error('predicate unavailable');
    const outcomes: number[] = [];
    const provider = new FilteringProvider<number>({
      provider: () => 5,
      predicateProvider: () => Promise.reject(failure),
    });
    provider.on('accepted', value => outcomes.push(value));
    provider.on('rejected', value => outcomes.push(value));

    await expect(provider.get()).to.be.rejectedWith(failure);
    expect(outcomes).to.deep.equal([]);
  });

  describe('events', function () {
    it('should emit accepted with the value', async function () {
      const provider = new FilteringProvider<number>({
        provider: () => 2,
        predicate: () => true,
      });
      const accepted: number[] = [];
      const rejected: number[] = [];

      provider.on('accepted', value => accepted.push(value));
      provider.on('rejected', value => rejected.push(value));

      await provider.get();

      expect(accepted).to.deep.equal([2]);
      expect(rejected).to.deep.equal([]);
    });

    it('should emit rejected with the value', async function () {
      const provider = new FilteringProvider<number>({
        provider: () => 2,
        predicate: () => false,
      });
      const accepted: number[] = [];
      const rejected: number[] = [];

      provider.on('accepted', value => accepted.push(value));
      provider.on('rejected', value => rejected.push(value));

      await provider.get();

      expect(accepted).to.deep.equal([]);
      expect(rejected).to.deep.equal([2]);
    });

    it('should not emit when the provider throws', async function () {
      const provider = new FilteringProvider<number>({
        provider: () => {
          throw new Error('provider failed');
        },
        predicate: () => true,
      });
      let emitted = false;

      provider.on('accepted', () => (emitted = true));
      provider.on('rejected', () => (emitted = true));

      await expect(provider.get()).to.be.rejectedWith('provider failed');
      expect(emitted).to.be.false;
    });

    it('should not emit when the predicate throws', async function () {
      const provider = new FilteringProvider<number>({
        provider: () => 1,
        predicate: () => {
          throw new Error('predicate failed');
        },
      });
      let emitted = false;

      provider.on('accepted', () => (emitted = true));
      provider.on('rejected', () => (emitted = true));

      await expect(provider.get()).to.be.rejectedWith('predicate failed');
      expect(emitted).to.be.false;
    });
  });

  describe('constructor', function () {
    it('should throw when neither predicate nor predicateProvider is given', function () {
      const opts = {
        provider: () => 1,
      } as unknown as FilteringProviderOptions<number>;

      expect(() => new FilteringProvider<number>(opts)).to.throw('predicate');
    });

    it('should throw when both predicate and predicateProvider are given', function () {
      const opts = {
        provider: () => 1,
        predicate: () => true,
        predicateProvider: () => () => true,
      } as unknown as FilteringProviderOptions<number>;

      expect(() => new FilteringProvider<number>(opts)).to.throw('Only one');
    });
  });
});
