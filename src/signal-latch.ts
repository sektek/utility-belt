import {
  type EMITTED_EVENTS,
  TypedEventEmitter,
} from './typed-event-emitter.js';
import type { ProviderComponent, ProviderFn } from './types/provider.js';
import type { ReadonlyStore, Store } from './types/store.js';
import type { StoreChange, UpdatingStore } from './types/store-updater.js';
import type { Predicate } from './types/predicate.js';
import type { SyncProvider } from './types/sync-provider.js';
import { getComponent } from './get-component.js';
import { toError } from './errors/to-error.js';
import { toUpdatingStore } from './local-updating-store.js';

const DEFAULT_SIGNAL = '';
const MAX_TIMER_DELAY = 2_147_483_647;

/**
 * Persisted state for one acquisition. The entries preserve the configured signal order.
 */
export type SignalLatchState = {
  readonly status: 'latched' | 'unlatched' | 'timedOut';
  readonly signals: ReadonlyArray<readonly [string, boolean]>;
  readonly deadline?: number;
};

/**
 * Receives a value carrying the acquisition key and attempts to record one signal.
 *
 * @template T - The value supplied by the signal source.
 */
export type SignalListener<T> = (value: T) => Promise<void>;

/**
 * Configuration for keyed signal acquisitions.
 *
 * @template T - The value from which to derive the acquisition key.
 * @template Name - The declared signal names. Omit for a single unnamed signal.
 */
export type SignalLatchOptions<T, Name extends string = never> = {
  /** Derives the storage key for each value. */
  keyProvider: ProviderComponent<string, T>;
  /** Distinct, nonblank signal names. Omit to use a single unnamed signal. */
  signals?: readonly Name[];
  /** Time from acquisition to expiry, in positive whole milliseconds. */
  timeoutMs?: number;
  /**
   * Acquisition store. Defaults to a fresh Map. Ordinary stores serialize updates
   * through the same object in one process. For other sharing scenarios, supply
   * an updating store that coordinates all writes to those keys.
   */
  store?: Store<SignalLatchState> | UpdatingStore<SignalLatchState>;
} & ([Name] extends [never] ? unknown : { signals: readonly Name[] });

type SignalName<Name> = [Name] extends [never] ? void : Name;
type SignalSnapshot = ReadonlyMap<string, boolean>;

/** Events emitted locally after an acquisition transition has committed. */
export type SignalLatchEvents = {
  /** The acquisition was created. */
  latched: (key: string, signals: SignalSnapshot) => void;
  /** The named signal was first recorded. The unnamed signal uses the empty string. */
  'signal:received': (key: string, name: string) => void;
  /** The final distinct signal was recorded. Fires after `signal:received`. */
  unlatched: (key: string, signals: SignalSnapshot) => void;
  /** The acquisition expired with signals outstanding. */
  timeout: (key: string, signals: SignalSnapshot) => void;
  /** The background timer failed to read or update the store. */
  timeoutError: (key: string, error: Error) => void;
};

function signalNames(
  signals: readonly string[] | undefined,
): readonly string[] {
  if (signals === undefined) return [DEFAULT_SIGNAL];

  if (!Array.isArray(signals) || signals.length === 0) {
    throw new TypeError('SignalLatch requires at least one signal name');
  }

  const names = [...signals];
  if (names.some(name => typeof name !== 'string' || name.trim() === '')) {
    throw new TypeError('SignalLatch signal names must be nonblank strings');
  }

  if (new Set(names).size !== names.length) {
    throw new TypeError('SignalLatch signal names must be distinct');
  }

  return names;
}

function expire(
  state: SignalLatchState | undefined,
): SignalLatchState | undefined {
  if (state?.status !== 'latched') return undefined;
  if (state.deadline === undefined || Date.now() < state.deadline)
    return undefined;
  return { ...state, status: 'timedOut' };
}

function receive(
  state: SignalLatchState | undefined,
  name: string,
): SignalLatchState | undefined {
  if (state?.status !== 'latched') return undefined;
  if (
    !state.signals.some(([signal, received]) => signal === name && !received)
  ) {
    return undefined;
  }

  const expiration = expire(state);
  if (expiration) return expiration;

  const signals = state.signals.map(
    ([signal, received]) => [signal, received || signal === name] as const,
  );
  const status = signals.every(([, received]) => received)
    ? 'unlatched'
    : 'latched';
  return { ...state, signals, status };
}

function removeTerminal(
  state: SignalLatchState | undefined,
): StoreChange<SignalLatchState> | undefined {
  if (state && state.status !== 'latched') return { type: 'delete' };
  return undefined;
}

function replaceState(
  value: SignalLatchState | undefined,
): StoreChange<SignalLatchState> | undefined {
  return value === undefined ? undefined : { type: 'set', value };
}

/**
 * A keyed countdown latch and predicate. The predicate passes only after all
 * configured signals have arrived for the acquisition. Use a fresh key for a
 * retry if signals for the previous attempt may still arrive.
 *
 * Instances sharing acquisition keys must agree on the required signal names.
 * The instance that creates the acquisition schedules its timer. A signal still
 * outstanding at the deadline can commit expiry if the timer has not done so.
 * If that instance exits, expiry is persisted when an outstanding signal next
 * arrives. Reading the predicate or snapshot does not change persisted state.
 *
 * @template T - The value from which to derive the acquisition key.
 * @template Name - The configured signal names, inferred from the options.
 */
export class SignalLatch<T, const Name extends string = never>
  extends TypedEventEmitter
  implements Predicate<T>, SyncProvider<SignalListener<T>, SignalName<Name>>
{
  declare readonly [EMITTED_EVENTS]: SignalLatchEvents;

  /** Reads a detached snapshot for a value, including retained terminal state. */
  readonly store: ReadonlyStore<SignalSnapshot, T>;

  private readonly keyFor: ProviderFn<string, T>;
  private readonly backingStore: UpdatingStore<SignalLatchState>;
  private readonly names: readonly string[];
  private readonly signalListeners: ReadonlyMap<string, SignalListener<T>>;
  private readonly timeoutMs?: number;
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();

  /**
   * Creates a latch with a stable set of required signals.
   *
   * @param opts - The key provider, signals, timeout, and backing store.
   * @throws {TypeError} If the signal list is empty or contains blank or duplicate names.
   * @throws {RangeError} If `timeoutMs` is outside the supported range.
   */
  constructor(opts: SignalLatchOptions<T, Name>) {
    super();
    this.keyFor = getComponent(opts.keyProvider, 'get', {
      name: 'keyProvider',
    });
    this.backingStore = toUpdatingStore(
      opts.store ?? new Map<string, SignalLatchState>(),
    );
    this.names = signalNames(opts.signals);
    if (
      opts.timeoutMs !== undefined &&
      (!Number.isSafeInteger(opts.timeoutMs) ||
        opts.timeoutMs <= 0 ||
        opts.timeoutMs > Number.MAX_SAFE_INTEGER - Date.now())
    ) {
      throw new RangeError(
        'SignalLatch timeoutMs must be a positive safe duration',
      );
    }
    this.timeoutMs = opts.timeoutMs;
    this.signalListeners = new Map(
      this.names.map(name => [name, (value: T) => this.record(value, name)]),
    );
    this.store = Object.freeze({ get: (value: T) => this.getSnapshot(value) });
  }

  /**
   * Creates an acquisition and emits `latched` after persistence succeeds.
   *
   * @param value - A value identifying the acquisition.
   * @returns True if created, or false if the key already has an acquisition.
   */
  async latch(value: T): Promise<boolean> {
    const key = await this.keyFor(value);
    const change = await this.backingStore.update(key, current =>
      replaceState(this.initialState(current)),
    );
    if (change?.type !== 'set') return false;
    const next = change.value;

    if (next.deadline !== undefined) this.scheduleTimeout(key, next.deadline);
    this.emit('latched', key, new Map(next.signals));
    return true;
  }

  /**
   * Retrieves the listener for a configured signal.
   *
   * @param signalName - A configured name for named latches. Omit for an unnamed latch.
   * @returns The listener to register with the signal source.
   * @throws {RangeError} If the supplied name or retrieval mode is invalid.
   */
  get(signalName: SignalName<Name>): SignalListener<T> {
    const name = signalName === undefined ? DEFAULT_SIGNAL : signalName;
    const listener =
      typeof name === 'string' ? this.signalListeners.get(name) : undefined;
    if (!listener || (name === DEFAULT_SIGNAL && signalName !== undefined)) {
      throw new RangeError(
        'SignalLatch requires a configured signal name or unnamed retrieval',
      );
    }
    return listener;
  }

  /**
   * Checks whether a retained acquisition has received all its signals.
   *
   * @param value - A value identifying the acquisition.
   * @returns True only for a successfully unlatched acquisition.
   */
  async test(value: T): Promise<boolean> {
    const key = await this.keyFor(value);
    return (await this.backingStore.get(key))?.status === 'unlatched';
  }

  /**
   * Deletes a retained terminal acquisition and its signal snapshot.
   *
   * @param value - A value identifying the acquisition.
   * @returns True if deleted, or false if missing or still latched.
   */
  async delete(value: T): Promise<boolean> {
    const key = await this.keyFor(value);
    const timer = this.timers.get(key);
    const change = await this.backingStore.update(key, removeTerminal);
    if (change?.type !== 'delete') return false;

    this.clearTimeout(key, timer);
    return true;
  }

  private initialState(
    current: SignalLatchState | undefined,
  ): SignalLatchState | undefined {
    if (current) return undefined;

    return {
      status: 'latched',
      signals: this.names.map(name => [name, false]),
      ...(this.timeoutMs === undefined
        ? {}
        : { deadline: Date.now() + this.timeoutMs }),
    };
  }

  private async getSnapshot(value: T): Promise<SignalSnapshot | undefined> {
    const key = await this.keyFor(value);
    const state = await this.backingStore.get(key);
    return state ? new Map(state.signals) : undefined;
  }

  private async record(value: T, name: string): Promise<void> {
    const key = await this.keyFor(value);
    const timer = this.timers.get(key);
    const change = await this.backingStore.update(key, current =>
      replaceState(receive(current, name)),
    );
    if (change?.type !== 'set') return;
    const next = change.value;

    if (next.status === 'timedOut') {
      this.clearTimeout(key, timer);
      this.emit('timeout', key, new Map(next.signals));
      return;
    }

    this.emit('signal:received', key, name);
    if (next.status === 'unlatched') {
      this.clearTimeout(key, timer);
      this.emit('unlatched', key, new Map(next.signals));
    }
  }

  private scheduleTimeout(key: string, deadline: number): void {
    const delay = Math.min(MAX_TIMER_DELAY, Math.max(0, deadline - Date.now()));
    this.clearTimeout(key, this.timers.get(key));
    const timer = setTimeout(() => this.onTimeout(key, deadline, timer), delay);
    timer.unref?.();
    this.timers.set(key, timer);
  }

  private async onTimeout(
    key: string,
    deadline: number,
    timer: ReturnType<typeof setTimeout>,
  ): Promise<void> {
    if (this.timers.get(key) !== timer) return;
    this.timers.delete(key);
    if (Date.now() < deadline) {
      this.scheduleTimeout(key, deadline);
      return;
    }

    try {
      const change = await this.backingStore.update(key, current =>
        replaceState(this.expireAt(current, deadline)),
      );
      if (change?.type === 'set') {
        this.emit('timeout', key, new Map(change.value.signals));
      }
    } catch (error) {
      this.emit('timeoutError', key, toError(error));
    }
  }

  private expireAt(
    state: SignalLatchState | undefined,
    deadline: number,
  ): SignalLatchState | undefined {
    return state?.deadline === deadline ? expire(state) : undefined;
  }

  private clearTimeout(
    key: string,
    timer: ReturnType<typeof setTimeout> | undefined,
  ): void {
    if (timer !== undefined && this.timers.get(key) === timer) {
      clearTimeout(timer);
      this.timers.delete(key);
    }
  }
}
