/**
 * Card metadata cache: a bounded in-memory map in front of IndexedDB.
 * Owned cards are pinned in memory; everything else is evicted LRU-style.
 */
import type { CardData } from '../domain/types';
import { getCardsByIds } from './api';

const DB_NAME = 'lexika';
const STORE = 'cards';
const MEMORY_LIMIT = 3000;
const STALE_MS = 1000 * 60 * 60 * 24 * 14;

let dbp: Promise<IDBDatabase | null> | null = null;
function db(): Promise<IDBDatabase | null> {
  if (dbp) return dbp;
  dbp = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbp;
}

function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return db().then((d) => new Promise((resolve) => {
    if (!d) return resolve(undefined);
    try {
      const t = d.transaction(STORE, mode);
      const req = run(t.objectStore(STORE));
      t.oncomplete = () => resolve(req ? (req.result as T) : undefined);
      t.onerror = () => resolve(undefined);
    } catch {
      resolve(undefined);
    }
  }));
}

const mem = new Map<number, CardData>();
const pinned = new Set<number>();
const listeners = new Set<() => void>();
let version = 0;

export const cacheVersion = () => version;
export function onCacheChange(fn: () => void) { listeners.add(fn); return () => listeners.delete(fn); }
function bump() { version++; listeners.forEach((f) => f()); }

function remember(c: CardData) {
  mem.delete(c.id);
  mem.set(c.id, c);
  if (mem.size > MEMORY_LIMIT) {
    for (const id of mem.keys()) {
      if (mem.size <= MEMORY_LIMIT) break;
      if (!pinned.has(id)) mem.delete(id);
    }
  }
}

export function getCard(id: number): CardData | undefined { return mem.get(id); }

export function putCards(cards: CardData[]) {
  if (!cards.length) return;
  cards.forEach(remember);
  void tx('readwrite', (s) => { cards.forEach((c) => s.put(c)); });
  bump();
}

export function pin(ids: Iterable<number>) { for (const id of ids) pinned.add(id); }

/** Loads the given ids from IndexedDB, then from the network for whatever is missing or stale. */
export async function ensureCards(ids: number[], opts?: { signal?: AbortSignal; network?: boolean }): Promise<void> {
  const missing = ids.filter((id) => !mem.has(id));
  if (missing.length) {
    const found: CardData[] = [];
    await tx('readonly', (s) => { for (const id of missing) { const r = s.get(id); r.onsuccess = () => { if (r.result) found.push(r.result as CardData); }; } });
    found.forEach(remember);
  }
  const need = ids.filter((id) => { const c = mem.get(id); return !c || Date.now() - c.fetchedAt > STALE_MS; });
  if (need.length && opts?.network !== false) {
    try { putCards(await getCardsByIds(need, { signal: opts?.signal })); } catch { /* keep stale data; UI shows what it has */ }
  } else if (missing.length) bump();
}
