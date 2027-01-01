import { EventEmitter } from 'eventemitter3';
import { expect } from 'chai';
import { setImmediate } from 'node:timers/promises';
import sinon from 'sinon';

import {
  type AnyEventListener,
  type EMITTED_EVENTS,
  type EventEmittingService,
  ProcessManager,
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
  declare readonly [EMITTED_EVENTS]: CounterEvents & {
    [reset]: () => void;
    '*': () => void;
  };
}

interface ObservableEmitter {
  onAny(listener: AnyEventListener): void;
  offAny(listener: AnyEventListener): void;
}

function observe(emitter: ObservableEmitter, listener: AnyEventListener) {
  emitter.onAny(listener);
  return () => emitter.offAny(listener);
}

const checkAnyListenerTypes: (
  check: (emitter: TypedEventEmitter) => void,
) => void = noOp;

checkAnyListenerTypes(emitter => {
  const listener: AnyEventListener = (event, ...args) => {
    const name: string | symbol = event;
    const values: unknown[] = args;
    // @ts-expect-error Observers must narrow payload arguments before use.
    const value: number = args[0];
    expect([name, values, value]).to.have.length(3);
  };
  const context = {};
  emitter.onAny(listener).onceAny(listener, context).offAny(listener, context);
  observe(new ProcessManager({}), listener)();
  // @ts-expect-error A catch-all listener receives a string or symbol.
  listener(42);
});

const checkTypes: (check: (counter: ResettableCounter) => void) => void = noOp;

checkTypes(counter => {
  const chained: ResettableCounter = counter
    .onAny(noOp)
    .onceAny(noOp)
    .offAny(noOp);
  expect(chained).to.equal(counter);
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

  describe('listener contexts', function () {
    const defaultContexts = [undefined, null, false, 0, 0n, NaN, ''];

    it('uses the emitter as the receiver for falsy named and catch-all contexts', function () {
      for (const context of defaultContexts) {
        const emitter = new TestCounter();
        const named = sinon.spy();
        const catchAll = sinon.spy();
        emitter
          .on('changed', named, context)
          .once('changed', named, context)
          .onAny(catchAll, context)
          .onceAny(catchAll, context);

        emitter.emit('changed', 1);

        expect(named.thisValues).to.deep.equal([emitter, emitter]);
        expect(catchAll.thisValues).to.deep.equal([emitter, emitter]);
      }
    });

    it('removes named and catch-all callbacks across receivers for a falsy context', function () {
      for (const context of defaultContexts) {
        const emitter = new TestCounter();
        const removed = sinon.spy();
        const retained = sinon.spy();
        const receiver = {};
        emitter
          .on('changed', removed)
          .once('changed', removed, receiver)
          .onAny(removed)
          .onceAny(removed, receiver)
          .on('changed', retained)
          .onAny(retained);

        emitter.off('changed', removed, context).offAny(removed, context);
        emitter.emit('changed', 1);

        sinon.assert.notCalled(removed);
        expect(retained.args).to.deep.equal([[1], ['changed', 1]]);
      }
    });
  });

  describe('catch-all listeners', function () {
    it('uses string event names for numeric keys in observations and diagnostics', async function () {
      class NumericEmitter extends TypedEventEmitter {
        declare readonly [EMITTED_EVENTS]: { 42: (value: number) => void };
      }

      const emitter = new NumericEmitter();
      const observer = sinon.spy();
      const report = sinon.spy();
      const syncFailure = new Error('numeric listener threw');
      const asyncFailure = new Error('numeric listener rejected');
      const named = sinon.stub().throws(syncFailure);
      emitter.emittedEventErrorHandler = report;
      emitter.onAny(observer).once(42, named);

      expect(emitter.emit(42, 1)).to.be.true;
      sinon.assert.calledOnceWithExactly(named, 1);
      emitter.once(42, sinon.stub().rejects(asyncFailure));
      expect(emitter.emit(42, 2)).to.be.true;
      await setImmediate();

      expect(observer.args).to.deep.equal([
        ['42', 1],
        ['emittedEvent:error', syncFailure, '42'],
        ['42', 2],
        ['emittedEvent:error', asyncFailure, '42'],
      ]);
      expect(report.args).to.deep.equal([
        [syncFailure, '42'],
        [asyncFailure, '42'],
      ]);
    });

    it('observes string and symbol emissions after named listeners', function () {
      const counter = new ResettableCounter();
      const first = sinon.spy();
      const second = sinon.spy();
      const named = sinon.spy();
      const literal = sinon.spy();
      const failure = new Error('counter failed');
      const context = {};

      expect(counter.emit(reset)).to.be.false;
      expect(counter.onAny(first)).to.equal(counter);
      counter.on('error', named).on('*', literal).onAny(second, context);

      expect(counter.emit('error', failure, 'test')).to.be.true;
      expect(counter.emit(reset)).to.be.true;
      expect(counter.emit('changed', 'other', 2)).to.be.true;
      expect(first.args).to.deep.equal([
        ['error', failure, 'test'],
        [reset],
        ['changed', 'other', 2],
      ]);
      expect(first.firstCall.args[1]).to.equal(failure);
      expect(first.firstCall.thisValue).to.equal(counter);
      expect(second.firstCall.thisValue).to.equal(context);
      sinon.assert.callOrder(named, first, second);
      sinon.assert.notCalled(literal);
      expect(counter.emit('*')).to.be.true;
      sinon.assert.calledOnceWithExactly(literal);
      expect(first.lastCall.args).to.deep.equal(['*']);
    });

    it('removes original callbacks and filters their contexts', function () {
      const counter = new TestCounter();
      const first = {};
      const second = {};
      const listener = sinon.spy();

      counter
        .on('changed', listener)
        .onAny(listener, first)
        .onceAny(listener, first)
        .onAny(listener, second);
      expect(counter.offAny(listener, first)).to.equal(counter);
      expect(counter.emit('changed', 1)).to.be.true;
      expect(listener.args).to.deep.equal([[1], ['changed', 1]]);
      expect(listener.thisValues).to.deep.equal([counter, second]);
      counter
        .onAny(listener, first)
        .offAny(listener)
        .onceAny(listener)
        .offAny(listener, counter);
      expect(counter.emit('changed', 2)).to.be.true;
      expect(listener.lastCall.args).to.deep.equal([2]);
      expect(listener.callCount).to.equal(3);
    });

    it('calls every once registration just once under reentrant emission', function () {
      const counter = new TestCounter();
      const context = {};
      const first = sinon.spy(function () {
        counter.emit('changed', 2);
      });
      const second = sinon.spy();

      expect(counter.onceAny(first, context)).to.equal(counter);
      counter.onceAny(second).onceAny(second);

      expect(counter.emit('changed', 1)).to.be.true;
      expect(counter.emit('changed', 3)).to.be.false;
      expect(first.args).to.deep.equal([['changed', 1]]);
      expect(first.firstCall.thisValue).to.equal(context);
      expect(second.args).to.deep.equal([
        ['changed', 2],
        ['changed', 2],
      ]);
    });

    it('isolates named listener introspection and removal', function () {
      const counter = new ResettableCounter();
      const observe = sinon.spy();
      counter.on('changed', observe).onAny(observe).onceAny(observe);

      expect(counter.eventNames()).to.deep.equal(['changed']);
      expect(counter.listeners('changed')).to.deep.equal([observe]);
      expect(counter.listenerCount('changed')).to.equal(1);

      expect(counter.removeAllListeners('changed')).to.equal(counter);
      expect(counter.eventNames()).to.be.empty;
      expect(counter.listeners('changed')).to.be.empty;
      expect(counter.listenerCount('changed')).to.equal(0);
      expect(counter.emit(reset)).to.be.true;
      expect(observe.args).to.deep.equal([[reset], [reset]]);
      counter.onceAny(observe).on(reset, observe);
      expect(counter.removeAllListeners()).to.equal(counter);
      expect(counter.eventNames()).to.be.empty;
      expect(counter.emit(reset)).to.be.false;
    });

    it('dispatches both groups before reporting synchronous failures', function () {
      const counter = new ResettableCounter();
      const report = sinon.spy();
      const namedAfterThrow = sinon.spy();
      const anyAfterThrow = sinon.spy();
      const anyFailure = new Error('observer failed');
      const observer = sinon.spy((event: string | symbol) => {
        if (event === reset) throw anyFailure;
      });
      counter.emittedEventErrorHandler = report;
      counter
        .on(reset, () => {
          throw undefined;
        })
        .on(reset, namedAfterThrow)
        .onAny(observer)
        .onAny(anyAfterThrow);

      expect(counter.emit(reset)).to.be.true;
      const [namedFailure] = report.firstCall.args;
      expect(namedFailure).to.be.instanceOf(Error);
      expect(namedFailure.cause).to.be.undefined;
      expect(report.args).to.deep.equal([
        [namedFailure, reset],
        [anyFailure, reset],
      ]);
      expect(observer.args).to.deep.equal([
        [reset],
        ['emittedEvent:error', namedFailure, reset],
        ['emittedEvent:error', anyFailure, reset],
      ]);
      expect(observer.firstCall.calledBefore(report.firstCall)).to.be.true;
      expect(anyAfterThrow.args).to.deep.equal(observer.args.slice(1));
      sinon.assert.notCalled(namedAfterThrow);
    });

    it('reports rejection after synchronous dispatch and contains diagnostic failures', async function () {
      const counter = new ResettableCounter();
      const failure = new Error('observer rejected');
      const diagnosticFailure = new Error('diagnostic observer rejected');
      const report = sinon.spy();
      const rejectingObserver = sinon.spy(async (event: string | symbol) => {
        throw event === reset ? failure : diagnosticFailure;
      });
      const throwingObserver = sinon.spy((event: string | symbol) => {
        if (event === 'emittedEvent:error') throw diagnosticFailure;
      });
      const later = sinon.spy();
      counter.emittedEventErrorHandler = report;
      counter.on('emittedEvent:error', () => {
        throw diagnosticFailure;
      });
      counter.onAny(rejectingObserver).onAny(throwingObserver).onAny(later);

      expect(counter.emit(reset)).to.be.true;
      sinon.assert.calledOnceWithExactly(later, reset);
      sinon.assert.notCalled(report);
      await setImmediate();

      sinon.assert.calledOnceWithExactly(report, failure, reset);
      expect(rejectingObserver.args).to.deep.equal([
        [reset],
        ['emittedEvent:error', failure, reset],
      ]);
      expect(throwingObserver.args).to.deep.equal(rejectingObserver.args);
      sinon.assert.calledOnce(later);
    });

    it('gives a one-time observer the original event before its diagnostic', function () {
      const counter = new TestCounter();
      const observer = sinon.spy();
      const diagnostic = sinon.spy();
      const failure = new Error('named listener failed');
      counter
        .on('changed', () => {
          throw failure;
        })
        .on('emittedEvent:error', diagnostic)
        .onceAny(observer);

      expect(counter.emit('changed', 1)).to.be.true;
      sinon.assert.calledOnceWithExactly(observer, 'changed', 1);
      sinon.assert.calledOnceWithExactly(diagnostic, failure, 'changed');
      sinon.assert.callOrder(observer, diagnostic);
    });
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
