/** Lokaler Speicher (IndexedDB) mit Arbeitsspeicher-Rückfall, falls der Browser Speicher verweigert. */
type Store = 'kv' | 'events'
const mem: Record<Store, Map<string, unknown>> = { kv: new Map(), events: new Map() }
let dbp: Promise<IDBDatabase | null> | null = null
const open = () => dbp ??= new Promise(res => {
  try { const r = indexedDB.open('little-us', 1); r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('events') }; r.onsuccess = () => res(r.result); r.onerror = () => res(null); r.onblocked = () => res(null) } catch { res(null) }
})
async function run<T>(s: Store, mode: IDBTransactionMode, f: (o: IDBObjectStore) => IDBRequest<T> | void, fb: () => T): Promise<T> {
  const d = await open(); if (!d) return fb()
  return new Promise((res, rej) => { try { const t = d.transaction(s, mode), q = f(t.objectStore(s)); t.oncomplete = () => res((q ? q.result : undefined) as T); t.onerror = t.onabort = () => rej(t.error) } catch (e) { rej(e) } })
}
const span = (p: string) => IDBKeyRange.bound(p, p + '\uffff')
export const db = {
  get: <T,>(k: string) => run<T | undefined>("kv", "readonly", o => o.get(k) as IDBRequest<T | undefined>, () => mem.kv.get(k) as T),
  set: (k: string, v: unknown) => run<void>('kv', 'readwrite', o => { o.put(v, k) }, () => { mem.kv.set(k, v) }),
  del: (k: string) => run<void>('kv', 'readwrite', o => { o.delete(k) }, () => { mem.kv.delete(k) }),
  keys: (p: string) => run<string[]>('kv', 'readonly', o => o.getAllKeys(span(p)) as IDBRequest<string[]>, () => [...mem.kv.keys()].filter(k => k.startsWith(p))),
  putEvents: <T extends { id: string }>(space: string, ev: T[]) => run<void>('events', 'readwrite', o => { for (const e of ev) o.put(e, space + '|' + e.id) }, () => { for (const e of ev) mem.events.set(space + '|' + e.id, e) }),
  delEvents: (space: string, ids: string[]) => run<void>('events', 'readwrite', o => { for (const i of ids) o.delete(space + '|' + i) }, () => { for (const i of ids) mem.events.delete(space + '|' + i) }),
  events: <T,>(space: string) => run<T[]>('events', 'readonly', o => o.getAll(span(space + '|')) as IDBRequest<T[]>, () => [...mem.events.entries()].filter(([k]) => k.startsWith(space + '|')).map(([, v]) => v as T)),
  async wipe(space: string) {
    await run<void>('events', 'readwrite', o => { o.delete(span(space + '|')) }, () => { for (const k of mem.events.keys()) if (k.startsWith(space + '|')) mem.events.delete(k) })
    await run<void>('kv', 'readwrite', o => { o.delete(span(space + ':')) }, () => { for (const k of mem.kv.keys()) if (k.startsWith(space + ':')) mem.kv.delete(k) })
  },
}
