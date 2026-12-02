// Creates fake backup files for testing. No real diver data. Run: node tests/make_fixtures.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'fixtures');
mkdirSync(OUT, { recursive: true });

// A small real JPEG (8x8 pink) as data URL, padded variants to simulate bigger photos
const JPEG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAAIAAgBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACP/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==';

const settings = (units) => ({ units, name: 'Test Diver', cert: 'Open Water Diver', certNo: 'TEST-123', priorDives: 12, priorHours: 9, lastBackup: null, changes: 3, welcomed: true });
const METRIC = { depth: 'm', press: 'bar', temp: 'C', weight: 'kg' };
const IMPERIAL = { depth: 'ft', press: 'psi', temp: 'F', weight: 'lb' };
const SITES = [['Mary\'s Place', 'Roatán, Honduras', 16.31, -86.56], ['Hole in the Wall', 'Roatán, Honduras', 16.300355, -86.599879], ['Blue Corner', 'Palau', 7.13, 134.22], ['Liberty Wreck', 'Tulamben, Bali', -8.274, 115.593]];

function scubaDive(i, u) {
  const s = SITES[i % SITES.length];
  const day = new Date(Date.UTC(2024, 0, 1) + i * 86400000 * 2).toISOString().slice(0, 10);
  return {
    id: 'fx' + i.toString(36) + 'a', n: 12 + i + 1, date: day, time: '09:30', site: s[0], loc: s[1], lat: String(s[2]), lon: String(s[3]),
    dtype: 'Scuba', entry: 'Boat', purpose: i % 7 === 0 ? 'Deep specialty' : '',
    maxd: String(u.depth === 'ft' ? 60 + (i % 40) : 18 + (i % 12)), avgd: String(u.depth === 'ft' ? 40 : 12), btime: String(40 + (i % 20)), rtime: '', stop: '3', si: '60', deco: '',
    gases: [{ o2: i % 3 === 0 ? '32' : '21', he: '', vol: u.press === 'psi' ? '80' : '12', start: u.press === 'psi' ? '3000' : '200', end: u.press === 'psi' ? '700' : '50' }],
    config: 'Single cylinder', suit: '3 mm', weight: u.weight === 'lb' ? '10' : '4',
    tsurf: u.temp === 'F' ? '84' : '29', tbot: u.temp === 'F' ? '81' : '27', vis: u.depth === 'ft' ? '80' : '25', current: 'Light', water: 'Salt', weather: 'Sunny',
    buddy: 'Buddy ' + (i % 5), instr: '', instrno: '', sig: null, life: 'Turtle, nudibranch "Anna" & <friends>', notes: 'Line one\nLine two, with comma',
    u, updated: new Date(Date.UTC(2024, 0, 1) + i * 1000).toISOString()
  };
}

function freeDive(i) {
  const day = new Date(Date.UTC(2025, 5, 1) + i * 86400000).toISOString().slice(0, 10);
  return { id: 'fd' + i, n: 12 + i + 1, date: day, time: '07:00', site: 'Dean\'s Blue Hole', loc: 'Long Island, Bahamas', lat: '23.107', lon: '-75.007', dtype: 'Freediving', fdisc: 'Constant weight (CWT)', ftime: '1:4' + (i % 10), fdist: '', fhold: '', fsi: '4', maxd: String(20 + i), gases: [], life: '', notes: '', u: METRIC, updated: new Date().toISOString() };
}

function logbook(dives, units, photoEvery, photoPad) {
  const photos = {};
  if (photoEvery) dives.forEach((d, i) => { if (i % photoEvery === 0) photos[d.id] = JPEG + (photoPad ? '' : ''); });
  return { format: 'pinkwhale-logbook', version: 1, exported: '2026-12-01T12:00:00.000Z', settings: settings(units), dives, photos };
}

const files = {
  'logbook-empty.json': logbook([], METRIC, 0),
  'logbook-1-dive.json': logbook([scubaDive(0, METRIC)], METRIC, 1),
  'logbook-500-dives-photos.json': logbook(Array.from({ length: 500 }, (_, i) => scubaDive(i, METRIC)), METRIC, 5),
  'logbook-freediving.json': logbook(Array.from({ length: 30 }, (_, i) => freeDive(i)), METRIC, 0),
  'logbook-imperial.json': logbook(Array.from({ length: 40 }, (_, i) => scubaDive(i, IMPERIAL)), IMPERIAL, 10),
  'map-state.json': {
    format: 'pinkwhale-map', version: 1, exported: '2026-12-01T12:00:00.000Z',
    state: { app: 'pinkwhale-map', v: 1, visits: { 'mary-s-place': { n: 4, last: '2026-11-20' }, 'hole-in-the-wall': { n: 1, last: '2026-11-21' } }, custom: [{ id: 'cu1', n: 'Secret Garden', c: 'Honduras', la: 16.3, lo: -86.5, t: 'reef', h: '' }], centers: [{ id: 'c1', n: 'Test Dive Centre', c: 'Honduras', la: 16.31, lo: -86.57, site: 'mary-s-place', cr: 5, h: 'Friendly' }], rates: { 'mary-s-place': { s: 5, d: '2026-11-20' } }, changes: 2, lastBackup: null },
    album: { a1: { site: 'mary-s-place', th: JPEG, tags: ['turtle'] }, a2: { site: 'cu1', th: JPEG, tags: [] } },
    full: { a1: JPEG, a2: JPEG }
  },
  'prototype-profile.json': { version: 1, profile: { name: 'Test Diver', email: 'test@example.com' }, certs: [{ agency: 'PADI', level: 'Open Water Diver', status: 'verified' }] }
};

for (const [name, obj] of Object.entries(files)) writeFileSync(join(OUT, name), JSON.stringify(obj));
writeFileSync(join(OUT, 'logbook-damaged.json'), JSON.stringify(files['logbook-1-dive.json']).slice(0, 300));
console.log('fixtures:', Object.keys(files).length + 1);
