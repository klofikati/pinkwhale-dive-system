## 6 Dec 2026 – PR #31 owner review fixes (Claude)
Ati's review on head 04baf28 asked for two wording changes:
- Persistent-storage message is no longer worded as a guarantee. It now reads: "This browser has granted persistent storage, which helps protect this app's data from automatic cleanup. It is not a backup: keep exporting your logbook regularly." The "not granted" message now says only a backup file is a safe copy. The backup status line stays first.
- The buttons now read "Open logbook backup" and "Open logbook restore" (also the iPhone warning button). Helper text: "These buttons open the Log screen with the right button highlighted. Tap it there to save or choose your backup file."
- Bug found by the new test: a site-wide button rule (`display:flex`) overrode the `hidden` attribute, so "Ask the browser to keep my data" still showed after storage was granted. Fixed with `.dive-safety [hidden]{display:none!important}`.
- Versions: `app.js?v=10`, `app.css?v=8`, Dive SW `pwds-20261206-v11`. run_dive_safety now has 31 checks (B10 checks the granted wording and that the button is hidden; B1 checks button text and helper text).
- **Authoritative local results:** backup_formats 9, cert_agency_other 11, dive_core 30, dive_pwa 45, dive_safety 31, dive_setup 27, entrypoint 9, format_core 10, map_core 14, photo_backup 39, shared_ui 29, branding 11, v6 39 = **304 checks, 0 failures**.

## 5 Dec 2026 – Stage 5d: data safety in the Dive app (Claude, branch `feature/stage5d-data-safety`, base PR #30)
Roadmap source: standalone plan §4 risks "Browser clears data → persist() + backup reminder" and "iPhone Home Screen app has separate storage → detect and show bring-your-logbook-in". Chosen because it protects divers' only copy of their logbook, needs no new storage and no owner cost decision (unlike Stage 6).
- `/dive/` Settings: "Privacy and backup" text replaced by a **Data safety** section:
  - Logbook backup status from the existing `settings.lastBackup` / `settings.changes` (same "due" rule as the logbook screen: no backup, >30 days, or 5+ changes). Shows dives/photos counts. Read error → "Could not read the logbook…", never "no dives". Empty → points to restore.
  - Browser keep-data state via `navigator.storage.persisted()`; "Ask the browser to keep my data" button (`persist()`) only when not already kept. Storage use via `estimate()`.
  - "Back up logbook now" / "Restore from a backup" open the shared logbook screen with that tool highlighted, using its existing `?do=backup|restore` support (`showView(name, action)`; URL set before mount, the screen removes the parameter).
- iPhone/iPad Home Screen app with an empty logbook: the existing warning now gives 3 steps (Safari → Log → Back up → restore here) and a "Restore from a backup" button.
- Writes nothing: no new keys, no DB/format changes. Tests prove the logbook record is byte-identical after opening Settings.
- Versions: `app.js?v=9`, `app.css?v=7`, Dive SW `pwds-20261205-v10`.
- Observations (not changed, for review): (1) the Settings unit reader (Stage 4a) uses `openDB()`, so just opening Settings on a fresh device creates the empty `pinkwhale-logbook` v1 database. Harmless (the logbook would create the same), but `readExisting()` would avoid it. (2) If a diver skips quick setup, the logbook's first-visit units dialog opens on top of the iPhone warning; the warning is visible after closing it.
- Test `tests/run_dive_safety.cjs` (27) added to CI.
- **Authoritative local results:** backup_formats 9, cert_agency_other 11, dive_core 30, dive_pwa 45, dive_safety 27, dive_setup 27, entrypoint 9, format_core 10, map_core 14, photo_backup 39, shared_ui 29, branding 11, v6 39 = **300 checks, 0 failures**.

## 5 Dec 2026 – PR #30 CI fix (Claude)
- `tests/run_dive_setup.cjs` S2 called `.includes()` on the `innerText()` promise; now awaited. Commit 719ea45, test-only. 273 checks pass locally.

## 5 Dec 2026 – Stage 5 entry-point test hardening
- First browser run confirmed the new bottom navigation and the standalone PWA suites, but the entry-point test timed out while clicking the animated Pinkwhale app-stamp button.
- This was a Playwright stability issue: the button animation prevented the click action from reaching a stable state. The test now invokes the same button click handler directly, without disabling or changing the user-facing animation.
- A fresh full browser workflow is required before Stage 5 can be marked verified.

## 5 Dec 2026 – one Settings place + 1-minute first-run setup (owner direction)
Owner: all preferences in one Settings screen, changeable any time, plus a quick setup right after "who are you" on first launch.
- `/dive/` first launch shows **Quick setup** (one screen, 4 questions): who are you (certified / want to learn / professional / not a diver yet), light/dark/follow phone, date format (shown with today's date), units (Metric or Imperial). "Save and start" or "Skip for now". Pre-selects current values, so existing divers see their own choices.
- Saves only to existing keys: role → `pwc_onboarding_v1` (same shape `/diver/` onboarding writes, merged), `pwc-theme`, `pwc_date_format`, logbook `settings.units` (+ `settings.welcomed=true` so the logbook's own welcome does not ask for units again). Only new key: `pwc_dive_setup_v1` (done flag). Skip writes nothing else.
- `/dive/` Settings: new "You" section (role + "Run the 1-minute setup again"), Metric/Imperial quick-choice buttons above the four unit selects. Theme and date format were already there (Stage 4a).
- Not done yet: the same quick setup inside the PWC `/diver/` onboarding (it already asks "who are you"); proposal: link its last step to the same setup.
- Test `tests/run_dive_setup.cjs` (22) in CI. Existing /dive/ tests pre-set the done flag. Versions: `app.js?v=7`, `app.css?v=6`, Dive SW `pwds-20261205-v8`.
- **Authoritative local results:** format_core 10, dive_pwa 45, map_core 14, backup_formats 9, shared_ui 29, entrypoint 9, dive_core 30, photo_backup 39, v6 39, branding 11, cert_agency_other 11, dive_setup 22 = **268 checks, 0 failures**.

## 5 Dec 2026 – "Other" agency with a typed name (owner approved the new field)
- `/diver/` certification form: picking **Other** shows "Agency name (not in the list)". Stored as `agency:"Other"` + new optional field `agencyOther` in the existing `pwc_diver_profile_v1` certification record (no new storage; listed agencies store no `agencyOther`).
- Editing a record whose agency is not in the list (for example older `"IANTD"`) now opens as Other + that name instead of silently blanking the agency on save (pre-existing loss risk, fixed).
- `/diver/` list, overview and `/dive/` profile show the typed name (escaped).
- Test: `tests/run_cert_agency_other.cjs` (11) added to CI. Versions: `diver.js?v=13`, root SW `pwc-20261205-v53.23`, `dive/app.js?v=6`, Dive SW `pwds-20261205-v7`.

## 5 Dec 2026 – PR #29 review fixes (Claude, owner OK'd fixing, no merge)
Branch `feature/stage5b-profile-qualifications`. Fixes from Claude's review comment on PR #29:
- `site/dive/app.js` `renderProfile()`: skips non-object certification entries (same rule as `/diver/` `normalize()`), so one broken entry no longer blanks the screen; count uses the filtered list. Dates go through the new shared `PWDCore.formats.formatDate` (follows `pwc_date_format`, default DD/MM/YYYY). Status wording matches `/diver/` ("Evidence available · not reviewed yet"). Newest first, undated last (display only). Hint when agency/name is missing.
- `site/shared/dive-core/format-core.js`: `formatDate()` + `dateOrder()`, same rules as `/diver/dates.js`. Asset `?v=2` everywhere it loads; root SW `pwc-20261205-v53.22`, Dive SW `pwds-20261205-v6`, `app.css/app.js?v=5`.
- `site/dive/app.css`: agency badge can shrink (`flex:0 1 auto; max-width:38%`), no sideways scroll at 360 px.
- No storage written, no format changed. Not done (needs owner decision): free-text name for "Other" agency in the `/diver/` form.
- **Authoritative local results:** format_core 10, dive_pwa 45, map_core 14, backup_formats 9, shared_ui 29, entrypoint 9, dive_core 30, photo_backup 39, v6 39, branding 11 = 235 checks, 0 failures.

## 5 Dec 2026 – Stage 5: public Dive System entry points
- Replaced the separate Logbook and Map items in the PWC home bottom app navigation with one `Dive System` entry pointing to `/dive/`.
- Added a primary `Open the Dive System` link to the home app menu. The old direct logbook/map links remain available and are labelled as classic routes.
- Added a prominent standalone Dive System card to `/app/`, with Android and iOS installation guidance and an explicit note that it installs separately from the Club app.
- Added `tests/run_entrypoint.cjs` and a CI step covering the home appbar, app menu, legacy link labels and Get the App page.

**Verification:** pending GitHub Actions for this Stage 5 branch. No deployment.

## 5 Dec 2026 – Stage 4a browser verification complete
- GitHub Actions run **#47474798993** on commit **af64b64a7743f08e85400c2a42f0cb2fc177d806** completed successfully.
- All nine browser suites passed – **209 checks, 0 failures**.
- The standalone PWA suite passed 31 checks covering existing profile data, theme/date-format/unit settings, persistence, and preservation of the existing dive count after changing default units.
- No new localStorage keys, IndexedDB schema changes, cloud sync, data migration, merge or deployment.

## 5 Dec 2026 – Stage 4a browser verification complete
- GitHub Actions run **#47474798993** on commit **af64b64a7743f08e85400c2a42f0cb2fc177d806** completed successfully.
- All nine browser suites passed – **209 checks, 0 failures**.
- The standalone PWA suite passed 31 checks covering existing profile data, theme/date-format/unit settings, persistence, and preservation of the existing dive count after changing default units.
- No new localStorage keys, IndexedDB schema changes, cloud sync, data migration, merge or deployment.

## 5 Dec 2026 – Stage 4a: central profile summary and settings
- Replaced the Profile placeholder with a privacy-minimal summary read from the existing `pwc_diver_profile_v1` record: display name, Diver ID and qualification count. Full editing remains linked to the existing Diver Profile page; health/emergency fields are not surfaced here.
- Replaced the Settings placeholder with controls for appearance (`pwc-theme`), date format (`pwc_date_format`) and logbook default units (the existing `pinkwhale-logbook` v1 `kv["db"].settings.units` record).
- Unit changes use the existing `PWDCore.logbook` API and preserve all other logbook fields and dives. Existing dives keep their own recorded units; the central selection only sets defaults for new dives.
- Name/certification editing remains in the Diver Profile to avoid maintaining duplicate profile values in the central Settings screen.
- Updated the PWA browser test to seed an existing diver profile and verify read/write behavior for the existing profile, theme, date-format and logbook-unit keys.
- Changed app asset versions: `app.js?v=3`, `app.css?v=3`, and Dive worker cache `pwds-20261205-v4`.

**Verification:** completed successfully in run #47474798993 (209 checks, 0 failures). No new localStorage keys, database versions, cloud sync, data migration or deployment.

## 5 Dec 2026 – Stage 3 PWA browser verification complete
- GitHub Actions run **#47474048108** on commit **4548ed9e7f94f1c1311ea6226adb12294d2461c7** completed successfully.
- All nine browser suites passed – **201 checks, 0 failures**. The standalone PWA suite passed 23 checks covering manifest identity/scope, existing logbook data reuse, app navigation, map dialog inclusion, no Google/Translate requests, service-worker scope/cache isolation, and offline relaunch of the app and map.
- OpenStreetMap tiles are cached as visited. The shell, shared modules, templates and local dive data are pre-cached; the entire world's map tiles are not downloaded.
- The iOS Home Screen storage split is handled with a backup/restore notice when an installed app has no existing logbook.
- No cloud sync, account, database migration, production merge or deployment.

## 5 Dec 2026 – Stage 3 initial standalone Dive PWA shell
- Added `/dive/` as a same-origin standalone app entry point with its own manifest identity, `/dive/` scope, name "Pinkwhale Dive", shortcuts, and existing Pinkwhale icon assets.
- Added a dedicated `/dive/sw.js` worker with a `pwds-` cache namespace. It pre-caches the app shell, logbook/map pages (used as source templates), shared data/UI modules and dive-site JSON; it also caches OpenStreetMap tiles as the diver browses. Its activation only deletes old `pwds-` caches and preserves PWC/foreign caches.
- Added a PWA shell with bottom navigation for Log, Map, Profile and Settings. Log and Map fetch the existing PWC page HTML, extract only the existing app root and its app-specific CSS, then mount the shared controllers. The PWC header/footer/translate UI is not inserted, and the screen markup is not duplicated.
- Profile is an explicit next-stage handoff to the existing Diver Profile page. Settings currently provides the shared light/dark/system appearance setting using the existing `pwc-theme` key; logbook unit/backup settings remain on the logbook screen until Stage 4 central settings.
- Added an iOS standalone-storage warning when the app detects a missing local logbook, explaining the Safari-to-Home-Screen backup/restore path.
- Added `tests/run_dive_pwa.cjs` and a CI step for manifest identity/scope, same-origin logbook reuse, screen navigation, no Google/Translate requests, cache isolation and offline relaunch.

**Verification:** completed successfully in run #47474048108 (201 checks, 0 failures). No account/cloud sync, database migration, or production deployment is included.

## 5 Dec 2026 – Stage 2b browser verification complete
- GitHub Actions run **#47473148724** on commit **ab5dabe01f138d34b50aeb09e7db95b3d45e2e35** completed successfully.
- All eight browser suites passed: shared map core (14), backup formats (9), date/unit formats (7), shared UI and mount/unmount lifecycle (28), shared dive core (30), logbook photo backup/restore (39), V6 diver regression (39), and personal branding (11) – **177 checks total, 0 failures**.
- The shared UI suite confirms both `mountLogbook(root)` and `mountMap(root)`, automatic mounting of the existing page roots, logbook install-listener cleanup, and remounting each screen on the same root.
- No IndexedDB schema, data, backup format, cloud sync, merge or deployment changes.

## 5 Dec 2026 – Stage 2b: mountable screen controllers
- Refactored the extracted logbook controller into `PWDUI.mountLogbook(root)`, returning `destroy()` and `isDestroyed()`. The existing `/logbook/` page auto-mounts its current `#lb` root, so the public page keeps its existing entry point.
- Refactored the map controller into `PWDUI.mountMap(root)` with the same lifecycle contract; `/divemap/` auto-mounts its current `#dm` root.
- Both controllers now resolve app element IDs within their supplied root. Their document/window-level event listeners are registered through `PWDUI.createScope(root)` and removed by `destroy()`.
- Dynamic logbook datalist and dialog elements are now appended inside the supplied root; temporary download anchors remain on `document.body`.
- Added destroyed-state guards to the initial async startup paths so a late database/data read cannot initialise a screen after it has been unmounted. The map compass permission callback also checks the scope before registering orientation listeners.
- Versioned the changed UI assets to `dom.js?v=2`, `logbook-screen.js?v=2`, and `map-screen.js?v=2`; root service-worker cache version is `pwc-20261205-v53.21`.
- Added browser tests for both public mount functions, automatic mounting of existing roots, unmount state, logbook global install-listener cleanup, and remounting each screen on the same root.

**Verification:** pending GitHub Actions on this Stage 2b branch. The prior Stage 2 extraction was independently verified by full browser run #47472611540; that run does not cover these new mount/unmount changes.

## 5 Dec 2026 – Shared screen lifecycle primitive
- Extended `site/shared/dive-ui/dom.js` with `PWDUI.createScope(root)`: root-scoped `byId()`, tracked event `listen()`, and idempotent `destroy()` cleanup.
- This establishes a small lifecycle contract for future mountable screen controllers without yet changing the extracted logbook/map controllers. Existing pages continue using their established DOM bindings.
- Added browser tests for root-scoped lookup, listener registration, listener removal on destroy, and safe behavior after destroy.
- Bumped the root service-worker cache to `pwc-20261205-v53.19`.

## 5 Dec 2026 – Dive map screen controller extracted
- Moved the existing inline dive-map application controller into `site/shared/dive-ui/map-screen.js` and loaded it synchronously from `/divemap/` at the same point in document order.
- Verified the extracted file is byte-for-byte identical to the pre-extraction controller on this branch. As with the logbook, this is a packaging/extraction step only; the controller still binds to its existing page DOM and is not yet a fully mountable `mount(root)` component.
- Added the map screen module to the root service-worker cache and bumped the cache version to `pwc-20261205-v53.18`.
- Updated the shared UI browser test to verify both external screen modules are loaded, with the existing structural screen baselines retained.
- GitHub Actions run #47472270659 completed successfully after the logbook extraction: all seven browser suites passed, including the 10 shared UI checks, 39 photo-backup checks, 39 V6 regression checks and personal-branding checks. That run preceded the map extraction; a fresh run is required for the current head.

**Next:** define and implement an explicit mount/unmount contract for the extracted screens, starting with the logbook. The current controllers still assume a single page-global DOM and should not be mounted under another shell until root scoping and lifecycle cleanup are tested.

## 5 Dec 2026 – Logbook screen controller extracted
- Moved the existing inline logbook application controller into `site/shared/dive-ui/logbook-screen.js` and loaded it synchronously from `/logbook/` at the same point in document order.
- Verified the extracted file is byte-for-byte identical to the pre-extraction controller on the Stage 2 branch. This is a packaging/extraction change only: it still binds to the existing page DOM and has not yet become a fully mountable `mount(root)` component.
- The logbook page continues to load `dom.js` first, so its local `esc()` delegates to the shared safe HTML helper.
- Added the screen module to the service-worker cache and bumped the cache version to `pwc-20261205-v53.17`.
- Updated the shared UI browser test to verify that the logbook screen module is loaded; retained the logbook/map structural baselines.
- A fresh CI run is required for this extraction. Do not infer test success from the earlier run, which covered the inline-script version.

**Next:** make the controller explicitly mountable by passing a root element and scoping DOM queries to that root. Do this in a follow-up slice with tests for one mounted instance and no global DOM assumptions; only then can the same logbook screen be mounted under the standalone `/dive/` shell.

## 5 Dec 2026 – Stage 2 UI compatibility baselines
- Extended `tests/run_shared_ui.cjs` to lock in the essential existing screen structure before any larger UI extraction: logbook title, primary dive/search/list controls and dialogs; map title, add-site/add-centre controls, search, map surface, details panel, album and backup controls.
- These are structural/interaction baselines, not pixel-perfect screenshot snapshots. They protect the core user-facing affordances while avoiding brittle screenshot diffs across browser/font rendering.
- The baseline additions are on the Stage 2 branch and require a fresh CI run; the earlier run covers the initial shared helper only.

## 5 Dec 2026 – Stage 2 started: shared UI foundation
- Created `site/shared/dive-ui/dom.js` as a presentation-only browser module. Its first shared primitive is `PWDUI.escapeHtml()`; it owns no dive data, storage, backup or business logic.
- The existing `/logbook/` and `/divemap/` pages now delegate their existing local `esc()` helper to the shared primitive. Their markup and generated content remain otherwise unchanged.
- Added the shared module to the root service-worker cache and bumped the cache version to `pwc-20261205-v53.16`.
- Added `tests/run_shared_ui.cjs` and a CI step to check script loading, escaping of HTML-sensitive characters, null handling, page errors and delegation from both existing pages.

**Scope note:** this is the first low-risk shared UI slice, not yet the mountable screen extraction. Next, establish stable visual/interaction baselines and extract the logbook screen into a `mount(el, { shell })` module while preserving the existing PWC page. Then repeat for the map. Do not start a generic UI framework or alter screen behaviour just to abstract it.

## 5 Dec 2026 – Stage 1b verification complete
- Corrected the ISO-date test's over-escaped regular expression; the production date helper was returning a valid local calendar date.
- GitHub Actions run **#47471537123** on commit **1a0cc096055492eaaea5c5cec2ac357471b0a47a** completed successfully.
- All seven browser-test suites passed: shared dive-map core, shared backup formats, shared date/unit formats, shared dive core, logbook photo backup/restore, V6 diver app regression, and personal branding.
- Existing logbook/map database names, versions, stores and backup envelope formats remain unchanged. No migration, cloud sync, merge or deployment occurred.

**Next:** Stage 2 is the shared UI extraction described in the architecture proposal: move the existing logbook and map interfaces into mountable modules while keeping the current `/logbook/` and `/divemap/` pages visually and behaviourally equivalent. First establish screenshot and interaction baselines, then extract one screen at a time. Avoid a generic backup read/write abstraction for now: the map and logbook restore flows have materially different safety and merge semantics, so a shared wrapper would add risk without enough benefit.

## 5 Dec 2026 – Stage 1b continued: shared formats and units
- Added `site/shared/dive-core/format-core.js` with shared ISO-date and depth/pressure conversion primitives.
- The dive map delegates its local ISO date helper to the shared module. The logbook delegates its existing metre and bar conversions to the same module; existing PPO2, MOD and SAC formulas and display rounding remain in the logbook.
- Both pages load the module and the root service worker caches it; cache version is now `pwc-20261205-v53.15`.
- Added `tests/run_format_core.cjs` and CI step for conversion constants, reverse conversions, ISO date output and page script loading.
- Shared backup envelope helpers are also in place: map v1 and logbook v1 / `multi-1` creation and validation are now centralised, with exact legacy keys retained. Restore merge/Replace orchestration intentionally remains unchanged.

**Verification:** the earlier map-core workflow run #47467213393 passed all six original test steps. A newer run was started after backup-format extraction, but the latest backup-format and format-core test suites must be confirmed on the current head before calling Stage 1b green.

**Next:** review the current CI result, correct any failures, then inspect whether a common backup read/write wrapper can be extracted without changing either format's existing restore semantics. No schema migration, cloud sync, merge or deployment.

## 5 Dec 2026 – Stage 1b continued: shared backup format helpers
- Added `site/shared/dive-core/backup-formats.js` with pure helpers for the two existing backup envelopes.
- The map page now uses the shared helper to create and validate `pinkwhale-map` v1 files. The logbook page uses it to create and validate `pinkwhale-logbook` v1 / `multi-1` files.
- The helpers deliberately do not own storage, merge policy, photo handling, or Replace semantics. Existing restore flows remain in their current pages while we establish format compatibility first.
- Both pages load the shared module; root service worker caches it and is bumped to `pwc-20261205-v53.14`.
- Added `tests/run_backup_formats.cjs` and a dedicated CI step for exact envelope-key, version, validation and payload-preservation checks.

**Verification:** PR #23 run #47467213393 completed successfully across all existing test steps, including the initial shared map adapter suite. The new backup-format suite has just been added and its CI result is pending; do not claim it passed until Actions completes.

**Remaining:** inspect and extract shared backup/restore orchestration only after compatibility tests pass. Keep map merge behavior and logbook Merge/Replace semantics unchanged. No cloud sync, data migration, merge or deployment.

## 5 Dec 2026 – Stage 1b started: shared map storage adapter
Branch: `feature/stage1b-map-core`, based on PR #22 head `977ec5e` (Stage 0 + Stage 1a). This is intentionally stacked on PR #22; do not merge it independently of its base.

- Added `site/shared/dive-core/map-store.js` as the shared adapter for the existing map database: `pinkwhale-map` v1 with stores `kv`, `album`, and `full`.
- The adapter preserves the existing record keys and values. It does not rename the database, bump its version, migrate records, or change the `pinkwhale-map` v1 backup format.
- `/divemap/` now loads the shared adapter and delegates its existing `openDB/get/put/del/all` calls to it. The map UI and restore/merge rules are otherwise unchanged in this first extraction.
- Root service worker caches the new adapter and is bumped to `pwc-20261205-v53.13`; its activation rule still deletes only its own old cache versions.
- Added `tests/run_map_core.cjs` for schema compatibility, state/album/photo read-write, legacy JSON export/restore and record deletion. Added this suite to the PR browser-test workflow.

**Verification status:** code and test have been committed to this branch, but the new suite has not yet run in GitHub Actions. Do not treat it as passed until the workflow reports success. The existing PR #22 workflow was still running during this work; its result must be checked separately.

**Still outstanding in Stage 1b:** extract the legacy map backup/restore logic into one shared backup module, then extract shared units/date helpers with compatibility tests. No cloud sync, schema migration, deployment or merge is included.

# Dive System app (issue #20): progress log

Shared log for owner, Claude and ChatGPT. Newest first. Plan: `docs/architecture/DIVE-SYSTEM-STANDALONE-PLAN.md` (PR #21).

## Decisions
- **4 Dec 2026, owner:** standalone app lives on the same origin at `https://pinkwhaleclub.com/dive/` (plan §2). Own domain only after accounts + sync work.
- Open: integration branch (recommend V53.10 + PR #19 becomes the new `development`), app display name on phone (proposal "Pinkwhale Dive").

## 4 Dec 2026 (night) – merged PR #19's new commit into this branch
PR #19 gained `8e34d2a` (Replace restore commits logbook + photos in ONE transaction). Merged into `claude/dive-stage0-1` (merge commit, no rebase). Conflict resolved by keeping PR #19's logic and moving its new storage function `replaceAllAtomic` **verbatim** into `site/shared/dive-core/logbook-store.js` (exported as `PWDCore.logbook.replaceAllAtomic`); `lastErr` reads in the new restore code go through `LBS.lastErr()`.
- **AUTHORITATIVE RESULT (final local run on `fc6505f`):** run_dive_core 30/30, run_photo_backup 39/39, run_v6 39/39, run_v53_9_branding 11/11 = **119 checks**. All counts in older entries below are intermediate and superseded.
- CI: `.github/workflows/dive-system-tests.yml` runs the same four suites on every pull request, so results no longer rely only on local runs.

## 4 Dec 2026 (later) – review fix on PR #22: read errors are never shown as an empty logbook
ChatGPT review: map and safety-copy reader dropped the core's read `error`.
- `/divemap/`: `readLogbook()` keeps the error; the page shows "Your logbook could not be read just now… Nothing was changed" (`#dmlogerr`) and shows no partial logbook dives/photos.
- `/diver/js/core/legacy.js`: `readLogbook()` **rejects** on a read error (core path and fallback path), so no partial `raw` is ever saved as a safety copy. The safety card then shows "Could not check this device"; "Make a safety copy" reports failure.
- New test C5 in `run_dive_core.cjs` aborts the readonly photo transaction (test-only `?pwdAbort=1` injection in the test script, nothing in the site) and checks core, map, safety reader and diver profile; plus a control run without the abort.
- Follow-up (ChatGPT review 2): fallback reader in `legacy.js` now tested too (healthy read + aborted read), plus a check that the logbook DB stays version 1. Core header no longer claims to be the literal only opener; read-error contract written in the core.
- _Intermediate run at that time (superseded, see the newest entry):_ run_dive_core 30/30, run_photo_backup 36/36, run_v6 39/39, run_v53_9_branding 11/11 = 116.
- Merge order (agreed in review): PR #19 first, then this PR; or retarget the stack once the owner picks the integration branch. Never merge this PR on its own.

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

**Tests at the time of this entry (intermediate; the authoritative result is in the newest entry at the top)**
| Suite | Result |
|---|---|
| `tests/run_dive_core.cjs` (new) | see final results above (30 / 30) |
| `tests/run_photo_backup.cjs` | 36 / 36 |
| `tests/run_v6.cjs` | 39 / 39 (was 4 pass, then crash) |
| `tests/run_v53_9_branding.cjs` | 11 / 11 (was crash) |

**Not done / next**
- Stage 1b: `map-store.js`, one `backup.js` (all old formats), shared `units.js`/`dates.js`.
- Stage 2: logbook/map UI as mountable modules. Stage 3: `/dive/` installable shell.
- Cloudflare "Workers Builds" check fails on every branch incl. base; build log only in owner's dashboard.


## 5 Dec 2026 – Stage 5 browser verification complete
- GitHub Actions run **#47540511428** on tested commit **98888b6edaa6052d2ada5bcaa2cdd386e8d686a1** completed successfully.
- All ten browser suites passed – **217 checks, 0 failures**. This includes the new public-entry-point suite (9/9), standalone Dive PWA (31/31), shared UI lifecycle (29/29), shared dive core (30/30), photo backup/restore (39/39), V6 regression (39/39), and the map, backup-format, date/unit and branding suites.
- The entry-point checks confirm the home navigation points to `/dive/`, classic logbook/map links remain available, and the Get the App page explains separate installation on Android/iOS.
- The follow-up documentation-only branch head is **d2c135645a747beaafba505d9e6693e5e3cd16df**; the tested application code is the commit above.
- No merge, deployment, account, cloud sync, data migration or IndexedDB changes.
