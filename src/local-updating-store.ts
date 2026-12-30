import type {
  StoreChange,
  StoreTransition,
  UpdatingStore,
} from './types/store-updater.js';
import type { Store } from './types/store.js';

const pendingUpdates = new WeakMap<object, Map<unknown, Promise<void>>>();

/**
 * Adapts an ordinary store by serializing updates through the same object in-process.
 *
 * @template T - The stored value.
 * @template K - The key identifying a value.
 * @param store - The backing store.
 * @returns The backing store or a view with a local updater.
 */
export function toUpdatingStore<T, K>(
  store: Store<T, K> | UpdatingStore<T, K>,
): UpdatingStore<T, K> {
  if ('update' in store) return store;

  const pending = pendingUpdates.get(store) ?? new Map();
  pendingUpdates.set(store, pending);

  return {
    get: store.get.bind(store),
    update: (key, transition) =>
      updateLocalStore(store, pending, key, transition),
  };
}

async function updateLocalStore<T, K>(
  store: Store<T, K>,
  pending: Map<unknown, Promise<void>>,
  key: K,
  transition: StoreTransition<T>,
): Promise<StoreChange<T> | undefined> {
  const previous = pending.get(key);
  let release!: () => void;
  const settled = new Promise<void>(resolve => (release = resolve));
  pending.set(key, settled);
  try {
    await previous;
    const change = transition(await store.get(key));
    if (change?.type === 'set') await store.set(key, change.value);
    if (change?.type === 'delete') await store.delete(key);
    return change;
  } finally {
    release();
    if (pending.get(key) === settled) pending.delete(key);
  }
}
