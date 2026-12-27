import { EventEmitter } from 'eventemitter3';
import { expect } from 'chai';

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
});
