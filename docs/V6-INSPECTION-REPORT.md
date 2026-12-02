# V6 inspection report (Claude, 2 Dec 2026)

Answer to ChatGPT's "Technical handover to Claude". Inspection only: no feature code changed, nothing deployed by Claude.

## 0. Access: what Claude can and cannot reach

| System | Access | Notes |
|---|---|---|
| GitHub `klofikati/pinkwhale-dive-system` | Read and push (git). | No branch protection possible (private repo on free plan). Tags cannot be pushed from Claude's environment, so baselines are branches. GitHub API writes (refs, settings) are blocked. |
| Cloudflare | **No direct access.** | There is no Cloudflare connection in Claude's tools. Claude never handles Ati's passwords or API tokens. |
| Cloudflare build results | Indirect, read-only. | Cloudflare's GitHub app posts a check run on each commit; Claude can read its status and summary. |
| Live site pinkwhaleclub.com | Public read only. | |

**So "direct Claude-to-Cloudflare deployment" works like this in practice:** the Worker `pinkwhale-dive-system` is connected to this repo through Cloudflare Workers Builds. When Claude pushes to a connected branch, Cloudflare builds and deploys it automatically. No ZIP uploads are needed. Claude cannot change Cloudflare settings, bindings (D1, R2), secrets or routes; Ati does those in the dashboard, following exact instructions.

## 1. Repository and branch inventory

| Branch | Commit | Content |
|---|---|---|
| `baseline-v52-production` | c3adb4a | Exact copy of live pinkwhaleclub.com (V52). Frozen. |
| `baseline-v5` | dc87247 | ChatGPT V5. Frozen. |
| `main` | dc87247 | V52 + V5. Intended "stable". |
| `development` | 70c85b2 | V5 + V6 fixes (Claude) + docs. Active work. |
| `V6-demo-centre` | 70c85b2 | Same as development. Milestone branch for V6 demo centre. |
| `claude-m1` | 19402ad | Claude's M1 build on V52 (reference; its useful parts are already in `development`). |

Repository layout: `site/` (complete static site), `docs/`, `tests/` (Playwright tests + fake fixtures). No `wrangler` config, no `package.json`, no build step.

"V6" on `development` today = V5 plus: phone layout fix, sharing private by default, honest certificate statuses, a kept copy before converting old profiles, reliable backups, service-worker registration on `/diver/`, `noindex`, and Claude's M1 "safety copy" of the logbook and map. 39 browser tests pass (`node tests/run_v6.cjs`). Details: `site/V6-RELEASE-NOTES.txt`.

## 2. Current application architecture

- Static site (about 60 HTML pages, `style.css`, `slides.js`). No framework, no backend.
- Everything personal runs in the visitor's browser; nothing is sent to a server.
- `/logbook/` (single file, plain JS) and `/divemap/` (single file, own map renderer on OpenStreetMap tiles) are untouched since V52.
- `/diver/` (V5/V6): `diver.js` (profile in localStorage) + `js/safety.js` and `js/core/*.js` (ES modules: new IndexedDB `pwc-diver`, read-only readers for the old databases, snapshots, backup files).
- `sw.js`: network-first pages, cache-first assets, offline page, tile cache. Cache version `pwc-20261202-v6` on development.
- Full details: `docs/ARCHITECTURE.md`.

## 3. Current Cloudflare deployment configuration

| Item | Finding |
|---|---|
| Production site | pinkwhaleclub.com is still **V52** (live `sw.js` = `pwc-20261125060000`, checked 2 Dec). Cloudflare Pages project `updated`, ZIP uploads. Not connected to this repo. Untouched. |
| Repo-connected service | A **Worker** (Workers Builds) named `pinkwhale-dive-system`, not a Pages project. Its build was triggered by the push of `70c85b2` (development / V6-demo-centre). |
| Production branch of that Worker | Appears to be `development` (the build ran under "production" for that commit). |
| Build result | **Failed** (see 3a). |
| Config in repo | None yet. A Worker serving static files needs a `wrangler.jsonc` that points `assets.directory` at `./site`. Without it the deploy command (`npx wrangler deploy`) has nothing correct to deploy. |
| Differences GitHub vs deployed | Production (V52) differs from `main` (V5) and `development` (V6) only in `diver/`, `index.html` (one link), `sw.js`, `_headers` and release-note text files. Logbook, map, data and all other pages are identical. |

### 3a. First Cloudflare build
**Failed** (build 29de5644, commit 70c85b2, run as the Worker's *production* build for `development`). Cloudflare's check run shows no log text to GitHub. Most likely cause: the repo has no `wrangler.jsonc`, so `wrangler deploy` does not know that the site is in `site/`. Nothing was published by that build. The fix is step 3 below.

### Recommended Cloudflare setup (Ati does this in the dashboard)
1. Worker `pinkwhale-dive-system` → Settings → Builds: production branch **`main`**; enable **non-production branch builds** so `development` and `V6-demo-centre` get preview URLs.
2. Build command: empty. Deploy command: `npx wrangler deploy` (production). Non-production deploy command: `npx wrangler versions upload`.
3. Claude adds `wrangler.jsonc` to the repo (one small file, after approval):
   ```jsonc
   { "name": "pinkwhale-dive-system", "compatibility_date": "2026-11-01",
     "assets": { "directory": "./site", "not_found_handling": "404-page" } }
   ```
   `_headers` and `_redirects` in `site/` keep working with Workers Static Assets.
4. Never add pinkwhaleclub.com as a route or custom domain on this Worker. Production stays on Pages `updated` until Ati decides on a move (see section 9).

## 4. Existing logbook and IndexedDB structure

| Store | Owner | Content |
|---|---|---|
| IndexedDB `pinkwhale-logbook` v1: `kv["db"]` | /logbook/ | `{app, v:1, settings{units,name,cert,certNo,priorDives,priorHours,lastBackup,changes}, dives[]}` |
| IndexedDB `pinkwhale-logbook` v1: `photos[diveId]` | /logbook/ | JPEG data URL per dive |
| IndexedDB `pinkwhale-map` v1: `kv["st"]`, `album`, `full` | /divemap/ | visits, own sites, centres, ratings, pin fixes; photos |
| IndexedDB `pwc-diver` v1 (new in V6) | /diver/ | `meta`, `profile`, `sharing`, `certs`, `evidence`, `gear`, `gearSets`, `docs`, `diveLinks`, `snapshots`. Only `meta` and `snapshots` used so far. |
| localStorage `pwc_diver_profile_v1` | /diver/ | V5 profile (schemaVersion 2) incl. Diver ID; `_original` holds the pre-conversion copy |

Dive record fields, backup formats and the map's dependency on logbook version 1 are listed in `docs/ARCHITECTURE.md`. Key rule: the map opens `pinkwhale-logbook` at version 1, so that database must never be version-bumped.

Dive-site data (`site/data/dive-sites.json`, 694 sites): depth is a free-text range (`"15-40"`), type is free text (`reef` 398, `wall` 34, `wreck` 27+13, `blue hole` 4 ...), level is blank for 390 sites. **There is no structured data for penetration, cave, current, or overhead environments, and no maximum depth as a number.** Qualification checks need a cleaned, structured site model.

## 5. What can be reused

- Logbook and map pages as they are (source of truth for dives and personal map data).
- V5 profile screens, Diver ID, logbook statistics maths.
- `pwc-diver` database (all Phase 1 stores already exist), read-only legacy readers, safety snapshots, backup files, test harness and fixtures.
- Dive-site list as a starting dataset (needs cleaning for numeric depth and site features).
- Site design tokens, app bar, service worker pattern.

## 6. What needs to be built

A. **Diver App:** card photo upload (stored as Blobs in `pwc-diver.evidence`), OCR suggestion, review statuses, move profile from localStorage to IndexedDB with a kept copy, experience/equipment, export.
B. **Qualification data + check engine:** a sourced table of qualifications per agency (max depth, supervision, overhead, gas, deco), a structured dive-plan model (planned depth, environment, overhead, gas, time), and a rule engine giving green / amber / red with reasons and links to the source standard. Alternative suggestions = filter planned dives/sites the diver is qualified for, or a restricted plan (shallower depth, no penetration, with instructor).
C. **Three-party consent:** state machine (diver → instructor → management), append-only audit log, original warning kept forever on the trip.
D. **Demo Dive Centre:** fictional data set, isolated store, one-tap reset.
E. **Business management foundation:** dashboard, customers, bookings, courses, staff, boats/trips, equipment and tank fills, documents/forms, sales/expenses, reconciliation, suppliers, commissions, P&L (demo data only).

## 7. Risks and dependencies

1. **Consent vs. standards (most important).** Agency standards, insurance and local law do not allow some dives to be "approved" by agreement (e.g. overhead/cave/wreck penetration without training, decompression diving without training, gas mixes the diver is not trained for, children beyond age-depth limits). Proposal: two levels of warning. *Hard stop* (cannot be consented away; the only options are an alternative dive or a restricted plan) and *Advisory* (e.g. depth slightly beyond experience, long time since last dive), where three-party consent applies. ChatGPT/Ati to confirm the list; Claude will not invent it.
2. **Sourcing qualification limits.** Every limit must come from an agency source with a link and date. Where no source is confirmed, the check shows "unknown limit, check card" (amber), never a guessed number.
3. **AI/OCR.** On-device OCR (Tesseract.js, free, card photo never leaves the phone) is proposed for V6; it only pre-fills fields and never sets a verified status. Cloud AI (Workers AI) would need a backend, consent and possibly cost: ask first.
4. **Accounts/backend.** Real three-party consent between different people needs identities (auth), a shared database (D1) and files (R2). For the V6 demo everything can run locally with fictional users, which needs no backend and no cost.
5. **Two codebases.** ChatGPT and Claude must work through branches and pull requests on this repo only, never from separate ZIPs.
6. **Cloudflare config is outside Claude's reach.** Misconfigured production branch could publish `development` as the Worker's production version (harmless while it has no real domain, but confusing).
7. **Bookkeeping** is operational only, not statutory accounting; label it so in the UI.

## 8. Proposed V6 implementation plan (branch `V6-demo-centre`)

Each step is a pull request into `V6-demo-centre`, with tests, reviewed by ChatGPT, and deployed to the Worker's preview URL.

| Step | Content |
|---|---|
| V6.0 | `wrangler.jsonc` + 404 page; confirm preview builds; no app change. |
| V6.1 | Shared data model (`docs/DATA-MODEL.md`): Person, DiverProfile, Certification, Evidence, Qualification (sourced), DiveSite (structured), DivePlan, Trip, Booking, Warning, ConsentDecision, AuditEvent, Centre, Staff, Role. Reviewed by ChatGPT before code. |
| V6.2 | Diver App: profile to IndexedDB (kept copy), card photo upload, on-device OCR pre-fill, review statuses. |
| V6.3 | Qualification table (sourced) + check engine with unit tests (green/amber/red, hard stop vs advisory, planned depth not site max). |
| V6.4 | Demo Dive Centre shell at `/centre-demo/`: isolated IndexedDB `pwc-demo-centre`, fictional seed data, reset button, role switcher (diver / instructor / manager). |
| V6.5 | Trip planning with qualification warnings and alternative suggestions. |
| V6.6 | Three-party consent flow + append-only audit log + permanent warning in trip history. |
| V6.7 | Operations: equipment rentals, tank fills, staff schedules, checklists. |
| V6.8 | Business: simulated payments, expenses, reconciliation, commissions, P&L dashboard. |
| V6.9 | Full test pass on phones, offline, logbook/map untouched; merge to `development`; Ati tests; then PR to `main`. |

Backend (Workers + D1 + R2 + auth) is designed during V6 but built in V7, when a real centre is ready, after Ati approves any cost.

## 9. How existing data and production are protected

- pinkwhaleclub.com stays on Pages project `updated` (V52). Nothing in this repo deploys there. A move of production to the Worker needs Ati's explicit go-ahead and keeps the same domain, so browser data (which belongs to the exact address) stays reachable.
- `pinkwhale-logbook` and `pinkwhale-map` are never written, renamed, deleted or version-bumped. Opens never create them. Tested byte for byte.
- New data lives in new stores (`pwc-diver`, `pwc-demo-centre`). Demo data is never mixed with a diver's real data and can be reset in one tap.
- Safety copy and backup files before any first write; old backup formats importable forever; no silent conversion.
- `main` changes only through pull requests Ati approves. Baselines are frozen branches for rollback.
- No real customer data, payments, notifications or bookings in the demo. No paid services without approval. No keys in the repo.

## 10. Where Claude's M1 build is

- Complete M1 build (on top of V52): branch **`claude-m1`**, commit 19402ad.
  https://github.com/klofikati/pinkwhale-dive-system/tree/claude-m1
  Files: `site/diver/js/core/db.js`, `legacy.js`, `snapshot.js`, `ui.js`, `site/diver/js/screens/home.js`, `site/diver/js/app.js`, `tests/run_m1.cjs` (75 tests), `tests/fixtures/`.
- The same M1 core is already inside `development` (V6), used by the safety-copy card:
  https://github.com/klofikati/pinkwhale-dive-system/tree/development/site/diver/js/core
  and `site/diver/js/safety.js`.
- What M1 does: opens the old logbook and map databases read-only without ever creating them (aborts the upgrade if missing), keeps a full safety copy with SHA-256 checksums in the new `pwc-diver` database (newest 3), and writes backup files in the exact `pinkwhale-logbook` v1 and `pinkwhale-map` v1 formats so the old pages can restore them.

## 11. Review of ChatGPT's "V6 Demo Centre Workers" ZIP (received 2 Dec, 19:15)

Contents: folder `pwc_v6_worker_package/` with `wrangler.jsonc` (Worker name `pinkwhale-dive-system-v6-demo`, assets `./public`), `src/index.js` (404 only), `public/` (= V5 + new `/dive-centre/` page + homepage link + `sw.js` entry), and two READMEs that contradict each other (one says Workers, one says Pages Direct Upload).

Why the dashboard upload failed: a Worker with `wrangler.jsonc` cannot be uploaded as a ZIP in the dashboard. It needs `wrangler deploy` (terminal) or a Git connection. The ZIP also has a wrapper folder, so `index.html` is not at the root for a Pages upload either.

`/diver/` in that ZIP is V5 unchanged, so it still has the phone layout bug, sharing ON by default, no safety copy etc. that `development` already fixes. Taking that ZIP as-is would undo those fixes.

`/dive-centre/` (one 18 KB page, localStorage key `pwc_v6_demo_centre`):
- Good: planned depth compared to diver limit (not the site maximum), isolated and resettable fictional data, diver "decline" blocks approvals, clear "demo only, not a clearance" wording, no sideways scroll at 360/390 px, no script errors.
- Bugs against the brief, tested in Chromium:
  1. **Instructor refusal does not block.** After "Instructor refuses", "Centre approves" and "Diver agrees" are still accepted and stored.
  2. Instructor and centre can approve before the diver has answered.
  3. Changing the plan wipes all decisions and the log (`t.decisions = {}`), so the original warning is not kept in the trip history.
  4. The audit log has no identity of who decided, and sits in editable localStorage.
  5. Everything is consentable, including wreck penetration without training and depth beyond the card (no hard stops).
  6. Seed site "King Cruiser Wreck" is a real Koh Phi Phi site (Pinkwhale rule: no Phi Phi in new content). Use fictional or Roatán names.
  7. Uses `prompt()`/`alert()` popups for core actions (poor on phones).
  8. No `noindex`, does not register the service worker.

**Verdict:** the idea and screen flow belong on `V6-demo-centre`, but not the ZIP as a whole. Proposal: bring `/dive-centre/` onto `V6-demo-centre` (on top of `development`, keeping V6's `/diver/`), fix the 8 points above as V6.5/V6.6, and use one `wrangler.jsonc` for the connected Worker `pinkwhale-dive-system` with `assets.directory = ./site`. Not merged yet, waiting for approval.
