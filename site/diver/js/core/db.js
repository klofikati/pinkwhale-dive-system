/* Pinkwhale Dive System: the Diver App's own database ("pwc-diver").
   The old "pinkwhale-logbook" and "pinkwhale-map" databases are never opened for writing here.
   All stores for Phase 1 are created in version 1, so later milestones need no version bump. */

export const DB_NAME = 'pwc-diver';
export const DB_VERSION = 1;
export const SCHEMA = 1;

// key-value stores (one record per key)
const KV_STORES = ['meta', 'profile', 'sharing'];
// collections (records carry their own "id")
const COLLECTIONS = ['certs', 'evidence', 'gear', 'gearSets', 'docs', 'diveLinks', 'snapshots'];

let dbPromise = null;

export function openDiverDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    let req;
    try { req = indexedDB.open(DB_NAME, DB_VERSION); } catch (e) { reject(e); return; }
    req.onupgradeneeded = () => {
      const db = req.result;
      KV_STORES.forEach(s => { if (!db.objectStoreNames.contains(s)) db.createObjectStore(s); });
      COLLECTIONS.forEach(s => { if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' }); });
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    req.onerror = () => reject(req.error || new Error('Could not open storage'));
    req.onblocked = () => reject(new Error('Storage is blocked by another open tab'));
  });
  dbPromise.catch(() => { dbPromise = null; });
  return dbPromise;
}

function run(store, mode, fn) {
  return openDiverDB().then(db => new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    let out;
    const r = fn(tx.objectStore(store));
    if (r) r.onsuccess = () => { out = r.result; };
    tx.oncomplete = () => resolve(out);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Write cancelled (storage full?)'));
  }));
}

export const get = (store, key) => run(store, 'readonly', s => s.get(key));
export const put = (store, value, key) => run(store, 'readwrite', s => (key === undefined ? s.put(value) : s.put(value, key)));
export const del = (store, key) => run(store, 'readwrite', s => s.delete(key));
export const getAll = store => run(store, 'readonly', s => s.getAll());

/* meta: schema version, first-run time, change log (last 200 entries) */
export async function getMeta() {
  const m = await get('meta', 'app');
  return m || null;
}

export async function logChange(action, detail) {
  const m = (await getMeta()) || newMeta();
  m.log = (m.log || []).concat([{ at: new Date().toISOString(), action, detail: detail || '' }]).slice(-200);
  m.updated = new Date().toISOString();
  await put('meta', m, 'app');
  return m;
}

export function newMeta() {
  const now = new Date().toISOString();
  return { app: 'pwc-diver', schema: SCHEMA, created: now, updated: now, log: [] };
}

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
