import {
  SERVICE_STARTED,
  SERVICE_STOPPED,
  Service,
  ServiceEvents,
} from './types/index.js';

import { AbstractComponent, ComponentOptions } from './abstract-component.js';
import type { EMITTED_EVENTS } from './typed-event-emitter.js';
import { ProcessManager } from './process-manager.js';

/**
 * Options for {@link AbstractService}.
 *
 * Extends {@link ComponentOptions} with an optional `processManager` for
 * lifecycle coordination.
 */
export type ServiceOptions = ComponentOptions & {
  /**
   * An existing {@link ProcessManager} to register this service with.
   * When provided, the service's `start` and `stop` are delegated to that
   * manager and no SIGTERM/SIGINT listeners are registered.
   * When omitted, a new internal `ProcessManager` is created automatically.
   */
  processManager?: ProcessManager;
};

/**
 * Base class for services that participate in a managed lifecycle.
 *
 * Extends {@link AbstractComponent} and implements {@link Service}
 * (`start` + `stop`). On construction it registers itself with a
 * {@link ProcessManager} so that it is started and stopped as part of the
 * application lifecycle:
 *
 * - If `opts.processManager` is supplied, the service registers with that
 *   manager and no signal listeners are added.
 * - If no `processManager` is supplied, a new internal `ProcessManager` is
 *   created (inheriting this service's `loggerProvider`) and the service
 *   registers with it. That manager installs SIGTERM/SIGINT listeners.
 *
 * The service emits the lifecycle events in {@link ServiceEvents}. The
 * default `start()` and `stop()` emit `service:started` and `service:stopped`
 * when changing lifecycle state. Both operations are available from the
 * initial state. Repeated calls within the same state have no effect.
 *
 * A subclass that overrides `start()` or `stop()` replaces the default and
 * must emit the events itself: `service:started`/`service:stopped` on
 * success, and `service:startError`/`service:stopError` with the original
 * error on failure, rethrowing the error unchanged.
 */
export abstract class AbstractService
  extends AbstractComponent
  implements Service
{
  declare readonly [EMITTED_EVENTS]: ServiceEvents;

  private lifecycleState: 'initial' | 'started' | 'stopped' = 'initial';

  constructor(opts: ServiceOptions = {}) {
    super(opts);

    if (opts.processManager) {
      opts.processManager.add(this);
    } else {
      const processManager = new ProcessManager({
        loggerProvider: this.loggerProvider,
      });
      processManager.add(this);
    }
  }

  /**
   * Moves the default lifecycle to started and emits `service:started`.
   * Subclasses overriding this method must handle startup and emit its outcome.
   */
  async start() {
    if (this.lifecycleState === 'started') {
      return;
    }
    this.lifecycleState = 'started';
    this.emit(SERVICE_STARTED);
  }

  /**
   * Moves the default lifecycle to stopped and emits `service:stopped`.
   * Subclasses overriding this method must handle shutdown and emit its outcome.
   */
  async stop() {
    if (this.lifecycleState === 'stopped') {
      return;
    }
    this.lifecycleState = 'stopped';
    this.emit(SERVICE_STOPPED);
  }
}
