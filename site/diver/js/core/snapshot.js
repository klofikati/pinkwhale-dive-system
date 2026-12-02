/* Safety snapshots: a full copy of the old logbook and map data, kept inside pwc-diver.
   Taken before the Diver App writes anything for the first time, and on request.
   The newest 3 are kept. */
import { get, put, getAll, del, uid, logChange, getMeta, newMeta } from './db.js';
import { readLogbook, readMap, readPrototype } from './legacy.js';

const KEEP = 3;

export async function sha256(text) {
  try {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  } catch (e) {
    return null; // crypto.subtle needs https or localhost
  }
}

/* Stable JSON (sorted keys) so the same data always gives the same checksum. */
export function stableStringify(v) {
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.map(stableStringify).join(',') + ']';
  return '{' + Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => JSON.stringify(k) + ':' + stableStringify(v[k])).join(',') + '}';
}

export async function fingerprint(lb, mp) {
  return {
    logbook: lb.exists ? await sha256(stableStringify({ db: lb.raw, photos: lb.photos })) : null,
    map: mp.exists ? await sha256(stableStringify({ st: mp.state, album: mp.album, full: mp.full })) : null
  };
}

export async function scan() {
  const [lb, mp] = await Promise.all([readLogbook(), readMap()]);
  const proto = readPrototype();
  return { lb, mp, proto };
}

export async function takeSnapshot(reason) {
  const { lb, mp, proto } = await scan();
  const fp = await fingerprint(lb, mp);
  const snap = {
    id: 'snap-' + uid(),
    at: new Date().toISOString(),
    reason: reason || 'manual',
    counts: { ...lb.counts, ...mp.counts, prototype: proto.exists ? 1 : 0 },
    checksums: fp,
    logbook: lb.exists ? { version: lb.version, db: lb.raw, photos: lb.photos } : null,
    map: mp.exists ? { version: mp.version, st: mp.state, album: mp.album, full: mp.full } : null,
    prototype: proto.exists ? proto.data : null
  };
  if (!(await getMeta())) await put('meta', newMeta(), 'app');
  await put('snapshots', snap);
  await logChange('snapshot', reason + ': ' + lb.counts.dives + ' dives, ' + lb.counts.photos + ' logbook photos, ' + mp.counts.albumPhotos + ' album photos');
  await prune();
  return snap;
}

async function prune() {
  const all = (await getAll('snapshots')).sort((a, b) => (b.at || '').localeCompare(a.at || ''));
  for (const s of all.slice(KEEP)) await del('snapshots', s.id);
}

/* Summaries without the heavy photo data, newest first */
export async function listSnapshots() {
  const all = await getAll('snapshots');
  return all.map(s => ({ id: s.id, at: s.at, reason: s.reason, counts: s.counts, checksums: s.checksums }))
    .sort((a, b) => (b.at || '').localeCompare(a.at || ''));
}

export async function getSnapshot(id) {
  return (await get('snapshots', id)) || null;
}
