import {
  Collector,
  EventEmittingService,
  SERVICE_STARTED,
  SERVICE_STOPPED,
  SERVICE_STOP_ERROR,
  ServiceEvents,
} from './types/index.js';
import {
  type EMITTED_EVENTS,
  TypedEventEmitter,
} from './typed-event-emitter.js';

export type QueueOptions = {
  /**
   * Maximum number of items the queue can hold. Default is Infinity.
   */
  maxSize?: number;
  /**
   * Duration in milliseconds to wait before rejecting an add operation when
   * the queue is full. Default is Infinity (i.e., never reject).
   */
  maxWaitAdd?: number;
  /**
   * Duration in milliseconds to wait before forcefully stopping the queue
   * when stop() is called. Default is 5000ms.
   */
  maxWaitStop?: number;
  /**
   * Duration in milliseconds to wait before checking for new items when the
   * queue is empty. Default is 100ms.
   */
  sleepDuration?: number;
  /**
   * Duration in milliseconds to wait before checking if space is available when
   * adding an item to a full queue. Default is to use the value of `sleepDuration`.
   */
  sleepDurationAdd?: number;
  /**
   * Duration in milliseconds to wait before checking if the queue has stopped
   * when stop() is called. Default is to use the value of `sleepDuration`.
   */
  sleepDurationStop?: number;
  /**
   * Whether to automatically stop the queue once it becomes empty.
   * Default is false.
   */
  stopOnEmpty?: boolean;
};

type Node<T> = { value: T; next: Node<T> | null };

/**
 * An async queue that implements {@link Collector} and `AsyncIterable`.
 *
 * A new queue accepts items immediately. It emits `service:started` when
 * restarted, `service:stopped` once `stop()` has drained the queue, and
 * `service:stopError` with the original error when `stop()` times out.
 * `start()` cannot fail, so `service:startError` is never emitted.
 *
 * @template T - The type of items held by the queue.
 */
export class Queue<T>
  extends TypedEventEmitter
  implements Collector<T>, AsyncIterable<T>, EventEmittingService<ServiceEvents>
{
  declare readonly [EMITTED_EVENTS]: ServiceEvents;

  #head: Node<T> | null = null;
  #tail: Node<T> | null = null;
  #size: number = 0;
  #running = true;
  #iterating = false;
  #maxSize: number;
  #maxWaitAdd: number;
  #maxWaitStop: number;
  #sleepDuration: number;
  #sleepDurationAdd: number;
  #sleepDurationStop: number;
  #stopOnEmpty: boolean = false;

  constructor(opts: QueueOptions = {}) {
    super();

    if (opts.maxSize !== undefined && opts.maxSize <= 0) {
      throw new Error('maxSize must be greater than 0');
    }
    this.#maxSize = opts.maxSize ?? Infinity;

    if (opts.maxWaitAdd !== undefined && opts.maxWaitAdd <= 0) {
      throw new Error('maxWaitAdd must be a non-negative number');
    }
    this.#maxWaitAdd = opts.maxWaitAdd ?? Infinity;

    if (opts.maxWaitStop !== undefined && opts.maxWaitStop <= 0) {
      throw new Error('maxWaitStop must be a non-negative number');
    }
    this.#maxWaitStop = opts.maxWaitStop ?? 5000;

    if (opts.sleepDuration !== undefined && opts.sleepDuration <= 0) {
      throw new Error('sleepDuration must be a non-negative number');
    }
    this.#sleepDuration = opts.sleepDuration ?? 100;

    if (opts.sleepDurationAdd !== undefined && opts.sleepDurationAdd <= 0) {
      throw new Error('sleepDurationAdd must be a non-negative number');
    }
    this.#sleepDurationAdd = opts.sleepDurationAdd ?? this.#sleepDuration;

    if (opts.sleepDurationStop !== undefined && opts.sleepDurationStop <= 0) {
      throw new Error('sleepDurationStop must be a non-negative number');
    }
    this.#sleepDurationStop = opts.sleepDurationStop ?? this.#sleepDuration;

    this.#stopOnEmpty = opts.stopOnEmpty ?? false;
  }

  async add(item: T): Promise<void> {
    if (this.#size >= this.#maxSize) {
      const startTime = Date.now();
      while (this.#size >= this.#maxSize && this.#running) {
        if (Date.now() - startTime >= this.#maxWaitAdd) {
          if (this.#maxWaitAdd <= 0) {
            throw new Error('Queue is full.');
          }
          throw new Error('Queue is full and max wait time exceeded');
        }
        await new Promise(resolve =>
          setTimeout(resolve, this.#sleepDurationAdd),
        );
      }
    }

    if (!this.#running) {
      throw new Error('Cannot add items to a stopped queue');
    }

    const node: Node<T> = { value: item, next: null };
    if (this.#tail) {
      this.#tail.next = node;
    } else {
      this.#head = node;
    }
    this.#tail = node;
    this.#size++;
  }

  /**
   * Restarts a stopped queue and emits `service:started`.
   * Calling this method while running has no effect.
   */
  start() {
    if (this.#running) {
      return;
    }
    this.#running = true;
    this.emit(SERVICE_STARTED);
  }

  /**
   * Stops the queue from accepting new items and waits for the queue to be
   * empty before resolving. If the queue does not become empty within the
   * maxWaitStop duration, an error is thrown.
   *
   * @throws {Error} If the queue does not become empty within the maxWaitStop
   *  duration.
   */
  async stop() {
    this.#running = false;
    const startTime = Date.now();
    while (this.#size > 0) {
      if (Date.now() - startTime >= this.#maxWaitStop) {
        const error = new Error('Queue stop timeout exceeded');
        this.emit(SERVICE_STOP_ERROR, error);
        throw error;
      }
      await new Promise(resolve =>
        setTimeout(resolve, this.#sleepDurationStop),
      );
    }
    this.emit(SERVICE_STOPPED);
  }

  async *[Symbol.asyncIterator]() {
    if (this.#iterating) {
      throw new Error('Queue is already being iterated');
    }
    this.#iterating = true;
    try {
      while (this.#running || this.#size > 0) {
        if (this.#size > 0) {
          const node = this.#head!;
          this.#head = node.next;
          if (!this.#head) this.#tail = null;
          this.#size--;
          yield node.value;
        } else {
          if (this.#stopOnEmpty) {
            await this.stop();
          } else {
            await new Promise(resolve =>
              setTimeout(resolve, this.#sleepDuration),
            );
          }
        }
      }
    } finally {
      this.#iterating = false;
    }
  }
}
