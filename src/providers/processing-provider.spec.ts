import { expect, use } from 'chai';
import chaiAsPromised from 'chai-as-promised';

import { ProcessingProvider } from './processing-provider.js';
import { noOp } from '../no-op.js';

use(chaiAsPromised);

const checkTypes: (
  check: (emitter: ProcessingProvider<string, number>) => void,
) => void = noOp;

checkTypes(emitter => {
  emitter.on(
    'processed',
    (input, output) => input.toUpperCase() + output.toFixed(),
  );
  // @ts-expect-error Input precedes output.
  emitter.emit('processed', 42, '42');
  // @ts-expect-error Unknown event.
  emitter.on('procesed', noOp);
});

describe('ProcessingProvider', function () {
  it('should process data using the provided handlers', async function () {
    const provider = new ProcessingProvider<number>({
      provider: () => 5,
      processor: (input: number) => input * 2,
    });

    await expect(provider.get()).to.eventually.equal(10);
  });

  it('should handle async provider and processor', async function () {
    const provider = new ProcessingProvider<number>({
      provider: async () => {
        return 5;
      },
      processor: async (input: number) => {
        return input * 3;
      },
    });

    await expect(provider.get()).to.eventually.equal(15);
  });

  it('should pass context to the provider', async function () {
    const provider = new ProcessingProvider<number, number, { factor: number }>(
      {
        provider: context => {
          return 10 * context.factor;
        },
        processor: (input: number) => input + 5,
      },
    );

    await expect(provider.get({ factor: 2 })).to.eventually.equal(25);
  });

  describe('events', function () {
    it('should emit processed with the input and output', async function () {
      const provider = new ProcessingProvider<number, string>({
        provider: () => 5,
        processor: (input: number) => `n${input}`,
      });
      const calls: [number, string][] = [];

      provider.on('processed', (input, output) => calls.push([input, output]));

      await provider.get();

      expect(calls).to.deep.equal([[5, 'n5']]);
    });

    it('should not emit processed when the provider throws', async function () {
      const provider = new ProcessingProvider<number>({
        provider: () => {
          throw new Error('provider failed');
        },
        processor: (input: number) => input,
      });
      let emitted = false;

      provider.on('processed', () => (emitted = true));

      await expect(provider.get()).to.be.rejectedWith('provider failed');
      expect(emitted).to.be.false;
    });

    it('should not emit processed when the processor throws', async function () {
      const provider = new ProcessingProvider<number>({
        provider: () => 1,
        processor: () => {
          throw new Error('processor failed');
        },
      });
      let emitted = false;

      provider.on('processed', () => (emitted = true));

      await expect(provider.get()).to.be.rejectedWith('processor failed');
      expect(emitted).to.be.false;
    });
  });
});
