import * as assert from 'node:assert/strict';
import { expect } from 'chai';
import sinon from 'sinon';

import {
  type Predicate,
  type Provider,
  SignalLatch,
  type SignalLatchState,
  type SignalListener,
  type StoreUpdateFn,
  type UpdatingStore,
  noOp,
} from './index.js';

const keyProvider = (key: string) => key;
const checkTypes: (check: () => void) => void = noOp;

checkTypes(async () => {
  const unnamed = new SignalLatch({ keyProvider });
  const named = new SignalLatch({ keyProvider, signals: ['first', 'second'] });
  const predicate: Predicate<string> = named;
  const unnamedProvider: Provider<SignalListener<string>> = unnamed;
  const namedProvider: Provider<
    SignalListener<string>,
    'first' | 'second'
  > = named;

  await predicate.test('job');
  await unnamedProvider.get();
  await namedProvider.get('first');
  named.get('second');
  // @ts-expect-error Unnamed latches do not accept a signal name.
  unnamed.get('first');
  // @ts-expect-error Named latches require a signal name.
  named.get();
  // @ts-expect-error Literal signal names are inferred.
  named.get('third');
  // @ts-expect-error Explicit named types require a signal list.
  new SignalLatch<string, 'first'>({ keyProvider }).get('first');
  // @ts-expect-error Store snapshots are lookup only.
  named.store.set('job', new Map());
  // @ts-expect-error Observers receive the key and name as strings.
  named.on('signal:received', (key: string, name: number) => [key, name]);
});

class AtomicStore implements UpdatingStore<SignalLatchState> {
  private readonly values = new Map<string, SignalLatchState>();

  get = (key: string) => structuredClone(this.values.get(key));

  update: StoreUpdateFn<SignalLatchState> = (key, transition) => {
    // An optimistic store can evaluate a transition more than once before committing.
    transition(this.get(key));
    const change = transition(this.get(key));
    if (change?.type === 'delete') this.values.delete(key);
    if (change?.type === 'set') {
      this.values.set(key, structuredClone(change.value));
    }
    return change;
  };
}

describe('SignalLatch', function () {
  afterEach(function () {
    sinon.restore();
  });

  it('provides a stable unnamed listener and retains a terminal snapshot until deletion', async function () {
    const provider = {
      prefix: 'job-',
      async get(id: number) {
        return this.prefix + id;
      },
    };
    const latch = new SignalLatch({ keyProvider: provider });
    const signal = latch.get();
    const latched = sinon.fake();
    const received = sinon.fake();
    const unlatched = sinon.fake();
    latch
      .on('latched', latched)
      .on('signal:received', received)
      .on('unlatched', unlatched);

    expect(latch.get()).to.equal(signal);
    await signal(1);
    expect(await latch.test(1)).to.be.false;
    expect(await latch.store.get(1)).to.be.undefined;
    expect(await latch.latch(1)).to.be.true;
    expect(await latch.latch(1)).to.be.false;
    expect(await latch.delete(1)).to.be.false;
    expect(await latch.store.get(1)).to.deep.equal(new Map([['', false]]));
    ((await latch.store.get(1)) as Map<string, boolean>).set('', true);
    expect(await latch.test(1)).to.be.false;

    await signal(1);
    await signal(1);
    expect(latched.calledOnceWithExactly('job-1', new Map([['', false]]))).to.be
      .true;
    expect(received.calledOnceWithExactly('job-1', '')).to.be.true;
    expect(unlatched.calledOnceWithExactly('job-1', new Map([['', true]]))).to
      .be.true;
    sinon.assert.callOrder(latched, received, unlatched);
    expect(await latch.test(1)).to.be.true;
    expect(await latch.delete(1)).to.be.true;
    expect(await latch.store.get(1)).to.be.undefined;
    expect(await latch.test(1)).to.be.false;
  });

  it('validates signal configuration and retrieval synchronously', function () {
    expect(() => new SignalLatch({ keyProvider, signals: [] })).to.throw(
      TypeError,
    );
    expect(
      () => new SignalLatch({ keyProvider, signals: ['one', 'one'] }),
    ).to.throw(TypeError);
    expect(() => new SignalLatch({ keyProvider, signals: ['  '] })).to.throw(
      TypeError,
    );
    expect(
      () => new SignalLatch({ keyProvider, timeoutMs: Number.NaN }),
    ).to.throw(RangeError);

    const signals = ['one'];
    const named = new SignalLatch({ keyProvider, signals });
    signals[0] = 'other';
    expect(named.get('one')).to.be.a('function');
    expect(() => named.get('other')).to.throw(RangeError);
    expect(() => Reflect.apply(named.get, named, [])).to.throw(RangeError);

    const unnamed = new SignalLatch({ keyProvider });
    expect(() => Reflect.apply(unnamed.get, unnamed, [''])).to.throw(
      RangeError,
    );
  });

  it('records distinct signals once across instances sharing a Map', async function () {
    await verifySharedAcquisition(new Map());
  });

  it('records distinct signals once when the store retries a transition', async function () {
    await verifySharedAcquisition(new AtomicStore());
  });

  it('retains a partial timeout snapshot and ignores later signals on the same key', async function () {
    const clock = sinon.useFakeTimers();
    const opts = {
      keyProvider,
      signals: ['first', 'second'],
      timeoutMs: 20,
      store: new AtomicStore(),
    } as const;
    const one = new SignalLatch(opts);
    const two = new SignalLatch(opts);
    const timeout = sinon.fake();
    const unlatched = sinon.fake();
    const received = sinon.fake();
    one
      .on('timeout', timeout)
      .on('unlatched', unlatched)
      .on('signal:received', received);
    two
      .on('timeout', timeout)
      .on('unlatched', unlatched)
      .on('signal:received', received);

    await one.latch('job');
    await two.get('first')('job');
    clock.setSystemTime(20);
    await two.get('first')('job');
    expect(timeout.called).to.be.false;
    await two.get('second')('job');
    await clock.tickAsync(20);

    const partial = new Map([
      ['first', true],
      ['second', false],
    ]);
    expect(timeout.calledOnceWithExactly('job', partial)).to.be.true;
    expect(unlatched.called).to.be.false;
    expect(received.calledOnceWithExactly('job', 'first')).to.be.true;
    expect(await one.test('job')).to.be.false;
    expect(await two.store.get('job')).to.deep.equal(partial);
    expect(await two.delete('job')).to.be.true;
  });

  it('expires pending acquisitions on the timer while preserving successful acquisitions', async function () {
    const clock = sinon.useFakeTimers();
    const latch = new SignalLatch({ keyProvider, timeoutMs: 20 });
    const timeout = sinon.fake();
    latch.on('timeout', timeout);
    await latch.latch('yes');
    await latch.latch('no');
    await latch.get()('yes');

    await clock.tickAsync(20);
    expect(timeout.calledOnceWithExactly('no', new Map([['', false]]))).to.be
      .true;
    expect(await latch.test('yes')).to.be.true;
    expect(await latch.test('no')).to.be.false;
    expect(await latch.delete('no')).to.be.true;
  });

  it('reports background storage failures and rejects caller-initiated failures', async function () {
    const clock = sinon.useFakeTimers();
    const store = new Map<string, SignalLatchState>();
    const latch = new SignalLatch({ keyProvider, timeoutMs: 20, store });
    const failure = new Error('storage unavailable');
    const error = sinon.fake();
    const timeout = sinon.fake();
    latch.on('timeoutError', error).on('timeout', timeout);
    await latch.latch('job');
    sinon.stub(store, 'get').throws(failure);

    await clock.tickAsync(20);
    expect(error.calledOnceWithExactly('job', failure)).to.be.true;
    expect(timeout.called).to.be.false;
    await assert.rejects(latch.get()('job'), failure);
    expect(error.calledOnce).to.be.true;
  });
});

async function verifySharedAcquisition(
  store: Map<string, SignalLatchState> | UpdatingStore<SignalLatchState>,
) {
  const opts = { keyProvider, signals: ['first', 'second'], store } as const;
  const one = new SignalLatch(opts);
  const two = new SignalLatch(opts);
  const latched = sinon.fake();
  const received = sinon.fake();
  const unlatched = sinon.fake();
  one
    .on('latched', latched)
    .on('signal:received', received)
    .on('unlatched', unlatched);
  two
    .on('latched', latched)
    .on('signal:received', received)
    .on('unlatched', unlatched);

  const created = await Promise.all([one.latch('job'), two.latch('job')]);
  expect(created).to.have.members([true, false]);
  expect(latched.calledOnce).to.be.true;
  await Promise.all([
    one.get('first')('job'),
    two.get('first')('job'),
    two.get('second')('job'),
  ]);

  const complete = new Map([
    ['first', true],
    ['second', true],
  ]);
  expect(received.args).to.have.deep.members([
    ['job', 'first'],
    ['job', 'second'],
  ]);
  expect(unlatched.calledOnceWithExactly('job', complete)).to.be.true;
  expect(await one.test('job')).to.be.true;
  expect(await two.store.get('job')).to.deep.equal(complete);
  const removed = await Promise.all([one.delete('job'), two.delete('job')]);
  expect(removed).to.have.members([true, false]);
}
