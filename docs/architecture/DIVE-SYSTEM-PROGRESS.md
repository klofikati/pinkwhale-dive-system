# Dive System app (issue #20): progress log

Shared log for owner, Claude and ChatGPT. Newest first. Plan: `docs/architecture/DIVE-SYSTEM-STANDALONE-PLAN.md` (PR #21).

## Decisions
- **4 Dec 2026, owner:** standalone app lives on the same origin at `https://pinkwhaleclub.com/dive/` (plan §2). Own domain only after accounts + sync work.
- Open: integration branch (recommend V53.10 + PR #19 becomes the new `development`), app display name on phone (proposal "Pinkwhale Dive").

## 4 Dec 2026 – Stage 0 + Stage 1a (branch `claude/dive-stage0-1`, stacked on PR #19)
Baseline: `claude/project-thread-ahj8u4` @ `5c89569` (V53.10 + PR #19 photo fix).

**Stage 0**
- `site/sw.js`: `activate` now deletes only its own old versions (`pwc-2…`). Before, it deleted every cache on the origin except its own and `pwc-tiles`, which would have wiped the future `/dive/` app's offline copy. `V` → `pwc-20261204-v53.12`.
- Test baseline repaired: `run_v6.cjs` and `run_v53_9_branding.cjs` failed on V53.10 because the V53.x role screen hides the app on first visit. Tests now pre-set a completed onboarding (`pwc_onboarding_v1`, certified diver). Branding test rewritten for the V53.10 controls (`pwbMode`, `pwbCustom`, `pwbNameIn`, `pwbA/B`, `pwbSave`, `pwbReset`; theme via shared `pwc-theme`).

**Stage 1a – shared logbook data core** (map store, backup module and units come in Stage 1b)
- New `site/shared/dive-core/logbook-store.js` (plain script, `window.PWDCore.logbook`): the storage + multi-photo block from PR #19 moved **verbatim** out of `/logbook/`, plus `readExisting()` (read-only, never creates the database, closes straight away).
- `/logbook/` uses it for all reads/writes (aliases; behaviour unchanged).
- `/divemap/` reads the logbook through it. It no longer creates an empty `pinkwhale-logbook` when none exists, and it now shows **every** photo of a dive (was only the cover).
- `/diver/diver.js` and `/diver/js/core/legacy.js` (safety copy) read through it. `legacy.js` keeps its own fallback reader only if the core script failed to load.
- No database names, versions, store layouts or backup formats changed.

**Tests (all run locally, headless Chromium)**
| Suite | Result |
|---|---|
| `tests/run_dive_core.cjs` (new) | 19 / 19 |
| `tests/run_photo_backup.cjs` | 36 / 36 |
| `tests/run_v6.cjs` | 39 / 39 (was 4 pass, then crash) |
| `tests/run_v53_9_branding.cjs` | 11 / 11 (was crash) |

**Not done / next**
- Stage 1b: `map-store.js`, one `backup.js` (all old formats), shared `units.js`/`dates.js`.
- Stage 2: logbook/map UI as mountable modules. Stage 3: `/dive/` installable shell.
- Cloudflare "Workers Builds" check fails on every branch incl. base; build log only in owner's dashboard.
