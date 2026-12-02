# Architecture (as of 2 Dec 2026)

## Current production site (branch `baseline-v52-production`)
- Static site, about 60 HTML pages, shared `style.css`, `slides.js`. No framework, no build step, no backend.
- Cloudflare Pages Direct Upload (ZIP), project `updated`. `_redirects` holds old WordPress 301s. No `404.html` (unknown URLs return the homepage).
- Outside services: Google Fonts, Google Translate widget, OpenStreetMap tiles, WhatsApp links. Nothing paid.
- Everything runs in the visitor's browser. Data leaves the device only as a backup file or a WhatsApp share.

## Browser storage in use (do not break)
| Store | Owner | Content |
|---|---|---|
| IndexedDB `pinkwhale-logbook` v1, store `kv`, key `db` | /logbook/ | `{app:"pinkwhale-logbook", v:1, settings, dives[]}` |
| IndexedDB `pinkwhale-logbook` v1, store `photos` | /logbook/ | one JPEG data URL per dive id |
| IndexedDB `pinkwhale-map` v1, store `kv`, key `st` | /divemap/ | visits, custom sites, centres, ratings, pin fixes |
| IndexedDB `pinkwhale-map` v1, stores `album`, `full` | /divemap/ | photo thumbnails and full photos |
| localStorage `pwc-theme`, `pwc-lang-asked` | all pages | look and language |
| localStorage `pwc_diver_profile_v1` | /diver/ (prototype, V5) | profile JSON (V5 writes schemaVersion 2 into this key) |

The map reads `pinkwhale-logbook` read-only at version 1.

### Logbook data
- Settings: units (depth m/ft, pressure bar/psi, temp C/F, weight kg/lb), name, cert, certNo, priorDives, priorHours, lastBackup, changes, welcomed.
- Dive: id, n, date, time, site, loc, lat, lon, dtype (Scuba/Freediving), entry, purpose, maxd, avgd, btime, rtime, stop, si, deco, fdisc, ftime, fdist, fhold, fsi, gases[{o2,he,vol,start,end}], config, suit, weight, tsurf, tbot, vis, current, water, weather, buddy, instr, instrno, sig (PNG), life, notes, u (units used), updated.
- Backup file: `{format:"pinkwhale-logbook", version:1, exported, settings, dives, photos}`. Restore: Merge (newer `updated` wins) or Replace.

### Map data
- `site/data/dive-sites.json`: 694 sites, 101 countries; keys id, n, c, r, la, lo, t, d, l, s, h, w, a (position quality).
- Backup file: `{format:"pinkwhale-map", version:1, exported, state, album, full}`.

## Service worker (`site/sw.js`)
Pages network-first with offline copy; other files cache-first with background refresh; tiles in cache `pwc-tiles` (no size limit yet). Bump `V` on every release.

## Target Phase 1 design
- Diver App at `/diver/`, plain JS modules: `diver/js/core/` (database, read-only legacy readers, snapshots, backup) and `diver/js/screens/` (one file per screen).
- New IndexedDB `pwc-diver` v1 with all Phase 1 stores created up front: `meta`, `profile`, `sharing` (key-value) and `certs`, `evidence`, `gear`, `gearSets`, `docs`, `diveLinks`, `snapshots` (keyPath `id`). Files (card photos, documents) as Blobs.
- The logbook stays the source of truth for dives; links between dives and gear/certs live in `pwc-diver`.
- Medical data and documents: passcode lock (WebCrypto AES-GCM), never shared without per-booking consent.
- Phase 3 will add accounts and a server (Cloudflare Pages Functions + D1/R2 free tier, subject to Ati's approval). The local Diver ID becomes linked to the account; local data stays the master copy until the diver turns sync on.
