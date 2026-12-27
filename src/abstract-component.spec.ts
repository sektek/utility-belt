import { expect, use } from 'chai';
import sinon from 'sinon';
import sinonChai from 'sinon-chai';

import { AbstractComponent, ComponentOptions } from './abstract-component.js';
import { type EMITTED_EVENTS } from './typed-event-emitter.js';
import { NullLoggerProvider } from './logging/index.js';
import { noOp } from './no-op.js';

use(sinonChai);

class ConcreteComponent extends AbstractComponent {
  constructor(opts?: ComponentOptions) {
    super(opts);
  }
}

type ReadyEvents = { ready: (id: string) => void };

class ReadyComponent extends AbstractComponent<{ id: string }> {
  declare readonly [EMITTED_EVENTS]: ReadyEvents;
}

class Poller extends ReadyComponent {
  declare readonly [EMITTED_EVENTS]: ReadyEvents & {
    polled: (count: number) => void;
  };
}

const checkTypes: (check: (poller: Poller) => void) => void = noOp;

checkTypes(poller => {
  poller.logger({ id: 'counter' });
  poller.on('ready', id => id.toUpperCase()).emit('polled', 1);
  // @ts-expect-error Derived events cannot replace the parent payload.
  poller.emit('ready', 1);
  // @ts-expect-error Unknown event.
  poller.on('missing', noOp);
});

describe('AbstractComponent', function () {
  describe('name', function () {
    it('should auto-generate a name using the class name', function () {
      const component = new ConcreteComponent();
      expect(component.name).to.match(/^ConcreteComponent#\d+$/);
    });

    it('should use the provided name', function () {
      const component = new ConcreteComponent({ name: 'my-component' });
      expect(component.name).to.equal('my-component');
    });

    it('should increment the counter for each unnamed instance of the same class', function () {
      const first = new ConcreteComponent();
      const second = new ConcreteComponent();
      const id1 = parseInt(first.name.split('#')[1]);
      const id2 = parseInt(second.name.split('#')[1]);
      expect(id2).to.equal(id1 + 1);
    });

    it('should maintain independent counters for different class names', function () {
      class OtherComponent extends AbstractComponent {}
      const a = new ConcreteComponent();
      const b = new OtherComponent();
      expect(a.name).to.match(/^ConcreteComponent#\d+$/);
      expect(b.name).to.match(/^OtherComponent#\d+$/);
    });
  });

  describe('loggerProvider', function () {
    it('should default to a NullLoggerProvider', function () {
      const component = new ConcreteComponent();
      expect(component.loggerProvider).to.be.instanceOf(NullLoggerProvider);
    });

    it('should use the provided loggerProvider', function () {
      const loggerProvider = new NullLoggerProvider();
      const component = new ConcreteComponent({ loggerProvider });
      expect(component.loggerProvider).to.equal(loggerProvider);
    });
  });

  describe('logger()', function () {
    it('should return the logger from the loggerProvider', function () {
      const fakeLogger = {};
      const loggerProvider = {
        get: sinon.fake.returns(fakeLogger),
        with: sinon.fake(),
      };
      const component = new ConcreteComponent({
        loggerProvider: loggerProvider as never,
      });
      expect(component.logger()).to.equal(fakeLogger);
    });

    it('should pass the object to loggerProvider.get()', function () {
      class TypedComponent extends AbstractComponent<{ requestId: string }> {}
      const loggerProvider = { get: sinon.fake(), with: sinon.fake() };
      const component = new TypedComponent({ loggerProvider });
      const obj = { requestId: 'abc' };
      component.logger(obj);
      expect(loggerProvider.get).to.have.been.calledOnceWith(obj);
    });
  });
});
