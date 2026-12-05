/* Read-only access to the existing Pinkwhale Club databases.
   - Never creates them: if a database does not exist yet, the open is cancelled
     (otherwise an empty database without stores would break the logbook page).
   - Never changes their version or contents.
   - Closes the connection straight after reading, so the logbook and map pages are never blocked. */

export const LOGBOOK = { name: 'pinkwhale-logbook', stores: ['kv', 'photos'] };
export const MAP = { name: 'pinkwhale-map', stores: ['kv', 'album', 'full'] };
export const PROTOTYPE_KEY = 'pwc_diver_profile_v1';

function openExisting(name) {
  return new Promise(resolve => {
    let req, created = false;
    try { req = indexedDB.open(name); } catch (e) { resolve({ db: null, error: String(e) }); return; }
    req.onupgradeneeded = () => {
      // The database did not exist. Cancel so nothing is created.
      created = true;
      try { req.transaction.abort(); } catch (e) { /* ignore */ }
    };
    req.onsuccess = () => {
      if (created) { req.result.close(); resolve({ db: null, missing: true }); return; }
      resolve({ db: req.result });
    };
    req.onerror = () => resolve({ db: null, missing: created, error: created ? null : String(req.error) });
    req.onblocked = () => resolve({ db: null, error: 'blocked' });
  });
}

function readStores(db, stores) {
  return new Promise(resolve => {
    const have = stores.filter(s => db.objectStoreNames.contains(s));
    const out = {};
    if (!have.length) { resolve(out); return; }
    let tx;
    try { tx = db.transaction(have, 'readonly'); } catch (e) { Object.defineProperty(out, '_error', { value: String(e) }); resolve(out); return; }
    have.forEach(s => {
      out[s] = {};
      const c = tx.objectStore(s).openCursor();
      c.onsuccess = () => { const k = c.result; if (k) { out[s][k.key] = k.value; k.continue(); } };
    });
    const failed = () => { Object.defineProperty(out, '_error', { value: String(tx.error || 'read aborted') }); resolve(out); };
    tx.oncomplete = () => resolve(out);
    tx.onerror = failed;
    tx.onabort = failed;
  });
}

async function readDatabase(def) {
  const o = await openExisting(def.name);
  if (!o.db) return { exists: false, missing: !!o.missing, error: o.error || null, version: null, data: {} };
  const db = o.db;
  const version = db.version;
  const storeNames = Array.from(db.objectStoreNames);
  const data = await readStores(db, def.stores);
  db.close();
  return { exists: true, version, storeNames, data, error: data._error || null };
}

/* Logbook: read through the shared dive core (/shared/dive-core/logbook-store.js), the one reader of
   "pinkwhale-logbook". kv["db"] = {app, v, settings, dives[]}, photos[diveId] = cover, photos["diveId|n"] = more photos.
   Falls back to the generic reader below only if the core script did not load. */
export async function readLogbook() {
  const core = typeof window !== 'undefined' && window.PWDCore && window.PWDCore.logbook;
  if (core) {
    const r = await core.readExisting();
    // A failed or partial read must never look like a valid (or empty) logbook: callers show "could not check".
    if (r.error) throw new Error('Logbook read failed: ' + r.error);
    return {
      exists: r.exists, version: r.version, error: r.error,
      settings: (r.raw && r.raw.settings) || null,
      dives: r.raw && Array.isArray(r.raw.dives) ? r.raw.dives : [], photos: r.photos,
      raw: r.raw,
      counts: { dives: r.raw && Array.isArray(r.raw.dives) ? r.raw.dives.length : 0, photos: r.counts.photos }
    };
  }
  const r = await readDatabase(LOGBOOK);
  if (r.error) throw new Error('Logbook read failed: ' + r.error);
  const db = (r.data.kv && r.data.kv.db) || null;
  const photos = r.data.photos || {};
  const dives = db && Array.isArray(db.dives) ? db.dives : [];
  return {
    exists: r.exists, version: r.version, error: r.error,
    settings: (db && db.settings) || null,
    dives, photos,
    raw: db,
    counts: { dives: dives.length, photos: Object.keys(photos).length }
  };
}

/* Map: kv["st"] = {app, v, visits, custom, centers, rates, pinfix}, album[...] thumbnails, full[...] photos */
export async function readMap() {
  const r = await readDatabase(MAP);
  const st = (r.data.kv && r.data.kv.st) || null;
  const album = r.data.album || {};
  const full = r.data.full || {};
  const visits = (st && st.visits) || {};
  return {
    exists: r.exists, version: r.version, error: r.error,
    state: st, album, full,
    counts: {
      sitesVisited: Object.keys(visits).filter(k => visits[k] && visits[k].n > 0).length,
      customSites: (st && Array.isArray(st.custom)) ? st.custom.length : 0,
      centres: (st && Array.isArray(st.centers)) ? st.centers.length : 0,
      albumPhotos: Object.keys(album).length
    }
  };
}

/* The earlier /diver/ prototype kept its profile in localStorage. Read only. */
export function readPrototype() {
  try {
    const raw = localStorage.getItem(PROTOTYPE_KEY);
    if (!raw) return { exists: false };
    const data = JSON.parse(raw);
    return { exists: true, data, size: raw.length };
  } catch (e) {
    return { exists: false, error: String(e) };
  }
}

/* Backup files in the exact formats the old pages export, so the old pages can restore them. */
export function logbookBackupFile(lb) {
  return {
    format: 'pinkwhale-logbook', version: 1, exported: new Date().toISOString(),
    settings: (lb.raw && lb.raw.settings) || {}, dives: lb.dives, photos: lb.photos
  };
}

export function mapBackupFile(mp) {
  return {
    format: 'pinkwhale-map', version: 1, exported: new Date().toISOString(),
    state: mp.state || {}, album: mp.album, full: mp.full
  };
}
