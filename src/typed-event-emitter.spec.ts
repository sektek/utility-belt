import { EventEmitter } from 'eventemitter3';
import { expect } from 'chai';
import { setImmediate } from 'node:timers/promises';
import sinon from 'sinon';

import {
  type EMITTED_EVENTS,
  type EventEmittingService,
  TypedEventEmitter,
  noOp,
} from './index.js';

type CounterEvents = {
  changed: (name: string, count: number) => void;
  error: (error: Error, name?: string) => void;
};

class Counter
  extends TypedEventEmitter
  implements EventEmittingService<CounterEvents>
{
  declare readonly [EMITTED_EVENTS]: CounterEvents;
}

const reset = Symbol('reset');

class ResettableCounter extends Counter {
  declare readonly [EMITTED_EVENTS]: CounterEvents & { [reset]: () => void };
}

const checkTypes: (check: (counter: ResettableCounter) => void) => void = noOp;

checkTypes(counter => {
  counter.once('error', (error, name) => name?.toUpperCase() ?? error.message);
  counter.listeners('changed')[0]('test', 1);
  // @ts-expect-error The arguments are in reverse order.
  counter.emit('changed', 1, 'test');
  // @ts-expect-error Only a string may follow the error.
  counter.emit('error', new Error(), 1);
  // @ts-expect-error Unknown event.
  counter.emit('missing');
  // @ts-expect-error Unknown event.
  counter.on('missing', noOp);
  // @ts-expect-error Invalid listener.
  counter.once('changed', (value: number) => value);
  // @ts-expect-error Unknown event.
  counter.addListener('missing', noOp);
  // @ts-expect-error Unknown event.
  counter.off('missing');
  // @ts-expect-error Unknown event.
  counter.removeListener('missing');
  // @ts-expect-error Unknown event.
  counter.removeAllListeners('missing');
  // @ts-expect-error Unknown event.
  counter.listenerCount('missing');
  // @ts-expect-error Unknown event.
  counter.listeners('missing');
});

class TestCounter extends TypedEventEmitter {
  declare readonly [EMITTED_EVENTS]: { changed: (value: number) => void };
}

const checkDiagnosticTypes: (check: (counter: TestCounter) => void) => void =
  noOp;

checkDiagnosticTypes(counter => {
  counter.on('changed', (value: number) => value);
  counter.on('emittedEvent:error', (error: Error, event: string | symbol) => [
    error,
    event,
  ]);
  const names: ('changed' | 'emittedEvent:error')[] = counter.eventNames();
  const subclassNames: 'changed'[] = names.filter(
    name => name !== 'emittedEvent:error',
  );
  for (const name of subclassNames) counter.emit(name, 1);
  // @ts-expect-error The event list may include a diagnostic name.
  const subclassOnly: 'changed'[] = counter.eventNames();
  expect(subclassOnly).to.be.an('array');
  counter.emit('changed', 1);
  // @ts-expect-error The subclass payload must remain typed.
  counter.emit('changed', '1');
  // @ts-expect-error Unknown event names must remain rejected.
  counter.on('unknown', () => {});
  // @ts-expect-error Diagnostic events require an Error and an event name.
  counter.emit('emittedEvent:error', 'changed');
});

describe('TypedEventEmitter', function () {
  it('retains EventEmitter3 behavior without installing an event map', function () {
    const counter = new ResettableCounter();
    expect(counter).to.be.instanceOf(EventEmitter);
    expect(Object.getOwnPropertySymbols(counter)).to.be.empty;

    const calls: string[] = [];
    const listener = function (this: string[], name: string, count: number) {
      this.push(name + count);
    };
    counter
      .addListener('changed', listener, calls)
      .once(reset, () => calls.push('reset'));
    expect(counter.listeners('changed')).to.deep.equal([listener]);
    expect(counter.eventNames()).to.have.members(['changed', reset]);
    expect(counter.emit('changed', 'value', 1)).to.equal(true);
    expect(counter.emit(reset)).to.equal(true);
    expect(counter.emit(reset)).to.equal(false);
    expect(
      counter.off('changed', listener, calls).listenerCount('changed'),
    ).to.equal(0);
    expect(calls).to.deep.equal(['value1', 'reset']);
  });

  it('forwards event tuples and preserves optional context', function () {
    const counter = new Counter();
    const forward = <E extends keyof CounterEvents>(
      event: E,
      ...args: Parameters<CounterEvents[E]>
    ) => counter.emit(event, ...args);
    const names: (string | undefined)[] = [];
    counter.on('error', (_error, name) => names.push(name));
    forward('error', new Error());
    forward('error', new Error(), 'test');
    expect(names).to.deep.equal([undefined, 'test']);
  });

  it('preserves dispatch results, context, and once behavior', function () {
    const counter = new TestCounter();
    const context = {};
    const listener = sinon.spy();
    expect(counter.emit('changed', 1)).to.be.false;
    counter.once('changed', listener, context);
    expect(counter.emit('changed', 2)).to.be.true;
    expect(counter.emit('changed', 3)).to.be.false;
    expect(listener.calledOnceWithExactly(2)).to.be.true;
    expect(listener.firstCall.thisValue).to.equal(context);
  });

  it('reports a listener throw and stops that dispatch', function () {
    const counter = new TestCounter();
    const diagnostic = sinon.spy();
    const handler = sinon.spy();
    const later = sinon.spy();
    counter.emittedEventErrorHandler = handler;
    counter.on('emittedEvent:error', diagnostic);
    counter.on('changed', () => {
      throw 'listener failed';
    });
    counter.on('changed', later);

    expect(counter.emit('changed', 1)).to.be.true;
    const [error, event] = diagnostic.firstCall.args;
    expect(error).to.be.instanceOf(Error);
    expect(error.cause).to.equal('listener failed');
    expect(event).to.equal('changed');
    expect(diagnostic.calledOnce).to.be.true;
    expect(handler.calledOnceWithExactly(error, event)).to.be.true;
    expect(later.called).to.be.false;
  });

  it('reports a thrown value that cannot be converted to a string', function () {
    const counter = new TestCounter();
    const thrown = Object.create(null);
    const diagnostic = sinon.spy();
    counter.on('emittedEvent:error', diagnostic);
    counter.on('changed', () => {
      throw thrown;
    });

    expect(counter.emit('changed', 1)).to.be.true;
    expect(diagnostic.calledOnce).to.be.true;
    expect(diagnostic.firstCall.args[0]).to.be.instanceOf(Error);
    expect(diagnostic.firstCall.args[0].cause).to.equal(thrown);
  });

  it('contains synchronous failures from the reporting handler', async function () {
    await checkReportingFailure('throws');
  });

  it('contains promise rejections from the reporting handler', async function () {
    await checkReportingFailure('rejects');
  });

  describe('listener promise rejections', function () {
    it('reports async functions, promises, and thenables after synchronous dispatch', async function () {
      const counter = new TestCounter();
      const diagnostic = sinon.spy();
      const handler = sinon.spy();
      const later = sinon.spy();
      const failure = new Error('async listener failed');
      counter.emittedEventErrorHandler = handler;
      counter.on('emittedEvent:error', diagnostic);
      counter.on('changed', async () => {
        throw failure;
      });
      counter.addListener('changed', () => Promise.reject('promise failed'));
      counter.once('changed', () => ({
        then(_resolve: unknown, reject: (reason: unknown) => void) {
          reject('thenable failed');
        },
      }));
      counter.on('changed', () => Promise.resolve('fulfilled'));
      counter.on('changed', later);

      expect(counter.emit('changed', 3)).to.be.true;
      expect(later.calledOnceWithExactly(3)).to.be.true;
      expect(diagnostic.called).to.be.false;
      await setImmediate();

      expect(diagnostic.callCount).to.equal(3);
      expect(handler.args).to.deep.equal(diagnostic.args);
      expect(
        diagnostic.args.map(([error, event]) => [error.message, event]),
      ).to.have.deep.members([
        ['async listener failed', 'changed'],
        ['promise failed', 'changed'],
        ['thenable failed', 'changed'],
      ]);
      expect(diagnostic.firstCall.args[0]).to.equal(failure);
      expect(counter.listenerCount('changed')).to.equal(4);
    });

    it('contains rejection from a diagnostic listener', async function () {
      const counter = new TestCounter();
      const handler = sinon.spy();
      const diagnostic = sinon.stub().rejects(new Error('diagnostic failed'));
      counter.emittedEventErrorHandler = handler;
      counter.on('emittedEvent:error', diagnostic);
      counter.on('changed', () => Promise.reject(new Error('listener failed')));

      counter.emit('changed', 1);
      await setImmediate();

      expect(diagnostic.calledOnce).to.be.true;
      expect(handler.calledOnce).to.be.true;
    });

    it('removes a duplicate once callback re-registered from its first invocation', function () {
      const counter = new TestCounter();
      let calls = 0;
      const listener = () => {
        calls += 1;
        if (calls === 1) counter.once('changed', listener);
      };
      counter.once('changed', listener);
      counter.once('changed', listener);

      expect(counter.emit('changed', 1)).to.be.true;
      expect(calls).to.equal(2);
      expect(counter.listenerCount('changed')).to.equal(0);
      expect(counter.emit('changed', 2)).to.be.false;
    });

    it('preserves callback identity and removal with duplicate contexts and once registrations', async function () {
      const counter = new TestCounter();
      const first = {};
      const second = {};
      const callback = sinon.stub().resolves();
      expect(counter.on('changed', callback, first)).to.equal(counter);
      expect(counter.addListener('changed', callback, second)).to.equal(
        counter,
      );
      expect(counter.once('changed', callback, second)).to.equal(counter);
      expect(counter.listeners('changed')).to.deep.equal([
        callback,
        callback,
        callback,
      ]);

      expect(counter.off('changed', callback, second, true)).to.equal(counter);
      expect(counter.listeners('changed')).to.deep.equal([callback, callback]);
      counter.once('changed', callback, second);
      counter.emit('changed', 1);
      await setImmediate();

      expect(callback.callCount).to.equal(3);
      expect(callback.thisValues).to.deep.equal([first, second, second]);
      expect(counter.listeners('changed')).to.deep.equal([callback, callback]);
      expect(counter.removeListener('changed', callback, first)).to.equal(
        counter,
      );
      expect(counter.listeners('changed')).to.deep.equal([callback]);
      counter.removeAllListeners('changed');
      expect(counter.listeners('changed')).to.be.empty;
      counter.addListener('changed', callback);
      counter.removeAllListeners();
      expect(counter.emit('changed', 2)).to.be.false;
    });
  });
});

async function checkReportingFailure(mode: 'throws' | 'rejects') {
  const counter = new TestCounter();
  const failure = new Error('listener failed');
  const reportingFailure = new Error('handler failed');
  const reporter = sinon.stub<[Error, string | symbol], unknown>();
  if (mode === 'throws') reporter.throws(reportingFailure);
  else reporter.rejects(reportingFailure);
  const diagnostic = sinon
    .stub<[Error, string | symbol], void>()
    .throws(new Error('diagnostic failed'));
  counter.emittedEventErrorHandler = reporter;
  counter.on('emittedEvent:error', diagnostic);
  counter.on('changed', () => {
    throw failure;
  });

  expect(counter.emit('changed', 1)).to.be.true;
  await setImmediate();
  expect(reporter.calledOnceWithExactly(failure, 'changed')).to.be.true;
  expect(diagnostic.calledOnceWithExactly(failure, 'changed')).to.be.true;
  expect(counter.emit('emittedEvent:error', failure, 'changed')).to.be.true;
  expect(reporter.calledOnce).to.be.true;
  expect(diagnostic.calledTwice).to.be.true;
}
