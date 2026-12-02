/* Demo Dive Centre storage. Isolated: its own localStorage key, fictional data only.
   Never reads or writes the logbook, map or Diver Profile data. */

export const KEY = 'pwc_demo_centre_v1';

const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

export function seed() {
  const people = [
    { id: 'i1', role: 'instructor', name: 'Marta Vega', title: 'Lead instructor (demo)' },
    { id: 'i2', role: 'instructor', name: 'Tom Okafor', title: 'Instructor (demo)' },
    { id: 'm1', role: 'manager', name: 'Lina Park', title: 'Centre manager (demo)' },
    { id: 'd1', role: 'diver', name: 'Alex Morgan', cert: 'Open Water Diver', certDepth: 18, training: [], dives: 12, lastDive: day(-14) },
    { id: 'd2', role: 'diver', name: 'Sam Lee', cert: 'Advanced Open Water Diver', certDepth: 30, training: ['deep'], dives: 48, lastDive: day(-35) },
    { id: 'd3', role: 'diver', name: 'Jamie Rivera', cert: 'Open Water Diver', certDepth: 18, training: [], dives: 6, lastDive: day(-570) },
    { id: 'd4', role: 'diver', name: 'Taylor Quinn', cert: 'Advanced Open Water + Wreck', certDepth: 30, training: ['wreck-penetration', 'deep'], dives: 85, lastDive: day(-7) },
    { id: 'd5', role: 'diver', name: 'Noa Haddad', cert: 'Junior Open Water Diver', certDepth: 12, training: [], dives: 5, lastDive: day(-60) }
  ];
  const sites = [
    { id: 's1', name: 'Coral Garden (demo)', maxDepth: 20, type: 'reef' },
    { id: 's2', name: 'Marisol Freighter Wreck (demo)', maxDepth: 32, type: 'wreck' },
    { id: 's3', name: 'Blue Drop Wall (demo)', maxDepth: 100, type: 'wall' }
  ];
  const trips = [
    newTrip({ id: 't1', name: 'Morning wreck dive', siteId: 's2', date: day(1), leadInstructorId: 'i1', plan: { depth: 24, activity: 'wreck-exterior' }, diverIds: ['d1', 'd2', 'd4'] }),
    newTrip({ id: 't2', name: 'Blue Drop wall', siteId: 's3', date: day(1), leadInstructorId: 'i2', plan: { depth: 22, activity: 'wall' }, diverIds: ['d1', 'd2', 'd3'] }),
    newTrip({ id: 't3', name: 'Wreck penetration (trained divers)', siteId: 's2', date: day(2), leadInstructorId: 'i1', plan: { depth: 28, activity: 'wreck-penetration' }, diverIds: ['d4', 'd2'] })
  ];
  return { app: 'pwc-demo-centre', v: 3, created: new Date().toISOString(), people, sites, trips };
}

export function newTrip({ id, name, siteId, date, leadInstructorId, plan, diverIds }) {
  return {
    id, name, siteId, date, leadInstructorId, diverIds: diverIds || [],
    planVersion: 1, plans: { 1: { ...plan, at: new Date().toISOString() } },
    responses: { 1: {} },          // responses[planVersion][diverId] = {diver, instructor, manager}; never overwritten
    notices: { 1: {} },            // notices[planVersion][diverId] = {at, reasons}: when the discrepancy was shown
    history: []                    // append-only; never cleared
  };
}

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (s && s.app === 'pwc-demo-centre' && Array.isArray(s.trips) && Array.isArray(s.people)) return upgrade(s);
    }
  } catch (e) { /* fall through to fresh demo */ }
  const s = seed();
  save(s);
  return s;
}

/* Earlier demo builds used "decisions". Keep that data (nothing is dropped), just add the new fields. */
function upgrade(s) {
  for (const t of s.trips) {
    if (!t.responses) t.responses = t.decisions || { [t.planVersion]: {} };
    delete t.decisions;
    if (!t.notices) t.notices = {};
    for (const version of Object.keys(t.notices)) {
      for (const diverId of Object.keys(t.notices[version] || {})) {
        const notice = t.notices[version][diverId];
        if (notice && !notice.note && Array.isArray(notice.reasons)) {
          notice.note = notice.reasons.map(x => String(x).split(' Suggestion:')[0]).join(' ');
          delete notice.reasons;
        }
      }
    }
    if (!t.history) t.history = [];
  }
  s.v = 3;
  return s;
}

export function save(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch (e) { return false; }
}

export function reset() {
  const s = seed();
  save(s);
  return s;
}

export function log(trip, actor, type, detail) {
  trip.history.push({
    at: new Date().toISOString(),
    planVersion: trip.planVersion,
    type,
    by: actor ? { id: actor.id, name: actor.name, role: actor.role } : { id: 'system', name: 'System', role: 'system' },
    detail
  });
}
