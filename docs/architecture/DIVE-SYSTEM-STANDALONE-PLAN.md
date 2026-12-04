# Standalone Dive System app + shared logbook/map: architecture plan (issue #20)

Status: **proposal, awaiting owner approval. No application code changed.**
Date: 4 Dec 2026 · Author: Claude (implementation lead) · Reviewer: ChatGPT

Inspected: `claude/project-thread-fynqid` @ `ce6d020` (V53.10) with PR #19 on top (`claude/project-thread-ahj8u4` @ `5c89569`, multi-photo fix). Also read `docs/project-handover/*` (PR #17), `docs/ARCHITECTURE.md`, PR #9 product-boundary docs and PR #8 backend foundation. `development` (`0aaf25a`) is the older V6 line and does **not** contain V53.x work, so it is not the right base today.

---

## 1. Assessment of what exists

### 1.1 Entry points today (all on `https://pinkwhaleclub.com`)
| Route | What it is | Coupling to PWC website |
|---|---|---|
| `/logbook/` | 558-line page; ~450 lines of inline JS = the whole logbook | Full PWC header, footer, donate dialog, `style.css`, `slides.js`, Google Translate + Google Fonts, PWC manifest |
| `/divemap/` | 623-line page; ~455 lines inline JS + 694-site JSON | Same PWC chrome; "Tell the club" sends to Pinkwhale WhatsApp |
| `/diver/` | Diver profile app (V53.x): tabs overview, personal, certifications, experience, equipment, health, documents, sharing, look & branding; role onboarding | Own shell; **also** loads centre operations/pricing (belongs to the professional product) |
| `/dive-centre/` | Demo centre workspace | Separate, out of scope here |
| `/app/` | "Get the app" install page | PWC page |

One service worker (`/sw.js`, scope `/`) and one manifest (`/manifest.webmanifest`, "Pinkwhale Club", start `/`). A second preview manifest `v53.webmanifest` exists (id `/v53/`, scope `/`).

### 1.2 Data storage (per origin, per device, per browser)
| Store | Writer | Readers |
|---|---|---|
| IndexedDB `pinkwhale-logbook` v1: `kv["db"]` = settings + dives; `photos` = cover `photos[id]` (+ `photos["id|n"]` extras after PR #19) | `/logbook/` | `/divemap/` (own copy of reader), `/diver/diver.js` (own reader), `/diver/js/core/legacy.js` (own reader) |
| IndexedDB `pinkwhale-map` v1: `kv["st"]`, `album`, `full` | `/divemap/` | — |
| IndexedDB `pwc-diver` (M1 safety snapshots), `pwc-diver-media` (profile/cert photos) | `/diver/` | `avatar.js` |
| localStorage `pwc_diver_profile_v1`, `pwc_onboarding_v1`, `pwc_diver_brand_v1`, `pwc_date_format`, `pwc_centre_ops_v1`, `pwc_centre_pricing_v1` | `/diver/` | various |
| localStorage `pwc-theme`, `pwc-lang-asked` | all pages | all pages |

Nothing leaves the device except backup files and WhatsApp shares. **There is no account and no cloud sync.** PR #8 is an undeployed Worker + D1 schema (health, `/me`, diver-id endpoints only).

### 1.3 Shared vs duplicated today
- **Shared already:** the data itself (same origin), `apps.css`, theme setting, `avatar.js`.
- **Duplicated:** the logbook DB reader exists **4 times** (logbook, divemap, diver.js, legacy.js). The map reader only knows the cover photo, so PR #19's extra photos are invisible on the map. Units/date formatting exists separately in logbook and `diver/dates.js`.
- **Tightly coupled:** logbook and map logic is inline inside PWC pages with PWC header/footer/donate/translate, so it cannot be reused in another shell without copying. Copying is what this plan must avoid.

### 1.4 Settings today (scattered across 5 places)
| Setting | Where now | Stored |
|---|---|---|
| Units (depth, pressure, temp, weight), name, cert, cert no., prior dives/hours | Logbook › Backup and tools › Settings | `pinkwhale-logbook` settings |
| Date format | `/diver/` | `pwc_date_format` |
| Light/dark/auto, language | Globe button on every PWC page | `pwc-theme`, `pwc-lang-asked` |
| Personal look & branding | `/diver/` tab | `pwc_diver_brand_v1` |
| Role ("who are you") | `/diver/` onboarding | `pwc_onboarding_v1` |
| Backup/restore | Logbook dialog, map buttons, separate files | 2 file formats |
| Help | `/help/` page with "Open settings" links | — |

Note the overlap: name and certification live both in logbook settings and in the diver profile.

---

## 2. Recommendation: one app, one origin, two entry points

**Serve the standalone Dive System from the same origin, under its own path: `https://pinkwhaleclub.com/dive/`.**

Why this is the smallest safe option:
- Same origin = same IndexedDB. Every diver who already has a logbook sees it in the new app on the same phone/browser with **zero migration**.
- No DNS, domain or production setting change.
- A separate web-app manifest (`id` and `scope` = `/dive/`) makes it a separate installable app with its own name, icon and start screen, without the PWC header/footer.
- PWC keeps `/logbook/` and `/divemap/` URLs (bookmarks, installed app, help links keep working); they become thin PWC-chrome pages that mount the **same** modules.

Alternatives assessed:
| Option | Verdict |
|---|---|
| Own domain or subdomain now (e.g. `dive.pinkwhaleclub.com`) | Different origin = **empty logbook** for every existing diver until accounts/sync exist. Not before Stage 6. |
| Copy the logbook into a second app | Rejected by the issue (two products to maintain). |
| Embed `/dive/` in PWC via iframe | Works (same origin) but gives poor scrolling/dialog/install behaviour on phones. Mounting shared modules is cleaner. |

A dedicated domain can come later, **after** cloud sync works, with an explicit "move my data" step for anyone not syncing (backup file export → import). Never a silent switch.

### 2.1 Folder and route plan (plain JS modules, no build step, as today)
```
site/
  shared/dive-core/          NEW – the only code that touches dive data
    logbook-store.js           read/write pinkwhale-logbook v1 (multi-photo from PR #19)
    map-store.js               read/write pinkwhale-map v1
    backup.js                  export/import: pinkwhale-logbook v1, pinkwhale-map v1,
                               + optional combined "everything" file; old files import forever
    units.js  dates.js         one formatter for both apps
    settings.js                registry over the EXISTING keys (no new copies)
    validation.js              dive record checks (used by form + import)
  shared/dive-ui/            NEW – mountable screens: mount(el, {shell})
    logbook-view.js  map-view.js  settings-view.js  onboarding-view.js
  dive/                      NEW – standalone app shell (no PWC header/footer)
    index.html                 Log (home)
    map/  profile/  settings/  welcome/
    manifest.webmanifest       id/start_url/scope "/dive/", own name + icons
    sw.js                      scope /dive/, cache prefix "pwds-"
  logbook/index.html         PWC chrome + mount(logbook-view)   (URL unchanged)
  divemap/index.html         PWC chrome + mount(map-view)       (URL unchanged)
  diver/                     profile app; uses dive-core; later mounted as /dive/profile/
  dive-centre/               professional product, untouched, not linked from /dive/
```
Pages instead of a JS router: each works offline as a normal navigation, simplest for the SW.

### 2.2 Data flow
```mermaid
flowchart LR
  subgraph Origin["https://pinkwhaleclub.com (one browser storage)"]
    PWC["PWC site<br>/logbook/ /divemap/ /diver/"] --> UI["shared/dive-ui"]
    APP["Dive System PWA<br>/dive/*"] --> UI
    UI --> CORE["shared/dive-core<br>(only data access)"]
    CORE --> LB[("pinkwhale-logbook v1")]
    CORE --> MP[("pinkwhale-map v1")]
    CORE --> DV[("pwc-diver / pwc-diver-media")]
    CORE --> LS[("localStorage settings keys")]
    CORE -. Stage 6, opt-in .-> SY[("pwc-sync<br>sync state + tombstones")]
  end
  CORE <-->|"backup files (all old formats)"| FILE["JSON backup"]
  SY <-. Stage 6 .-> API["Worker API + D1<br>R2 for photos"]
```

---

## 3. Staged plan (each stage = one PR into the integration branch, owner approves each)

**Stage 0 – groundwork (small)**
- Land PR #19 after review. Owner decides the integration branch: recommend making V53.10 + PR #19 the new `development` (current `development` is the old V6 line).
- Fix root `sw.js`: its `activate` deletes **every** cache except its own; change to delete only its own `pwc-2…` versions so a `/dive/` SW cache is never wiped.
- Add legacy fixtures: real V52-era logbook and map backups + a pre-populated IndexedDB, used by every later stage.

**Stage 1 – shared core (no visible change)**
- Move all logbook/map DB access, backup/restore, units and date formatting into `shared/dive-core/`. Logbook, map, `diver.js`, `legacy.js` call it; the 3 extra readers are deleted.
- Formats, DB names and versions unchanged. Map gains PR #19's extra photos as a side effect.

**Stage 2 – shared UI (no visible change)**
- Move the inline logbook and map UI into `shared/dive-ui/` as `mount()` modules. `/logbook/` and `/divemap/` keep their PWC chrome and look identical (screenshot comparison at 360/390/1280 px).

**Stage 3 – standalone PWA shell `/dive/` (first installable milestone, Android first)**
- Own manifest + icons + SW, bottom nav Log · Map · Profile · Settings, works fully offline after first visit.
- No PWC header/footer/donate, no Google Translate, Permanent Marker self-hosted (OFL) so no Google request. "Tell the club" becomes optional.
- Acceptance: installs from Chrome on Android, opens offline, shows the same dives/photos/map marks as `/logbook/` in the same browser, Lighthouse-style manifest checks pass.

**Stage 4 – optional onboarding + central Settings**
- First launch: "Who are you?" (existing roles) then an optional, skippable short setup: name, units, date format, light/dark. Everything else later. Nothing sensitive asked.
- One ⚙ Settings screen (same module in `/dive/settings/` and from PWC `/diver/`):
  1. Profile & account (name, role; account later)
  2. Appearance & branding (theme, language, personal look, text size)
  3. Logbook & units (units, date format, prior dives/hours)
  4. Map (offline tiles cache size/clear; more only if needed)
  5. Privacy, data & backup (one "back up everything" button, restore, storage usage; sync later)
  6. Help & about (`/help/` content, version, licences)
- It reads/writes the **existing** keys. Name/cert overlap: profile is the source; the logbook's printed name is prefilled from it but never silently overwritten.
- `/help/` keeps instructions only; its "Open settings" links point to the new screen.

**Stage 5 – PWC entry point polish**
- PWC nav keeps "Dive logbook / Dive map"; add "Open the Pinkwhale Dive app"; `/app/` explains installing `/dive/`.
- Move centre operations/pricing out of the personal `/diver/` shell into the Dive System professional area (per PR #9), so the personal app stays personal.

**Stage 6 – accounts and cloud sync (separate approval; may have running costs)**
- Build on PR #8 (Cloudflare Worker + D1; photos in R2). Auth provider still to choose (see PR #9 `AUTH-PROVIDER-OPTIONS.md`): email + password, optional passkeys, no Google requirement.
- Sync is **opt-in and off by default**. Local IndexedDB stays the master copy; sync state lives in a new DB `pwc-sync` (record revision, device id, last-sync, deletion tombstones), never in the old DBs.
- Dives already carry `id` + `updated`: per-dive merge; when both sides changed since last sync, keep **both** versions and ask (never drop). Photos content-hashed (SHA-256) so they upload once and are verified by count + hash, the same "verified restore" rule as PR #19.
- Medical data stays device-encrypted and is not synced until the step-up-auth rules in PR #9 are built.
- Only after sync is proven: optional own domain, with an explicit move-my-data step.

**Stage 7 – app stores (later)**
- Google Play via Trusted Web Activity wrapping `/dive/` (needs `/.well-known/assetlinks.json` and a Play developer account, one-off fee: owner approval). iOS App Store needs a native wrapper and an Apple developer fee; decide after Stage 6.

---

## 4. Risks and compatibility
| Risk | Mitigation |
|---|---|
| Refactor breaks existing logbooks | DB names/versions/schemas untouched; legacy fixtures; Stage 1–2 must be behaviour-identical before any new feature |
| **iPhone:** home-screen web apps get storage separate from Safari, so an installed `/dive/` app on iOS starts empty even on the same origin | Detect empty-store-in-standalone on iOS and show "bring your logbook in" (export from Safari, import here). Real fix = Stage 6 sync. Android Chrome shares storage, so no issue there |
| Root SW wipes `/dive/` caches (current code) | Stage 0 fix + test |
| Two SWs with overlapping scopes | `/dive/sw.js` only controls `/dive/`; test both register and update independently |
| Backup formats drift | One `backup.js`; tests import every old format (logbook v1 single photo, PR #19 multi-photo, map v1) forever |
| Browser clears data (storage pressure) | Request `navigator.storage.persist()` in the app; backup reminder stays |
| Domain change later empties data | Not done until sync works; explicit migration only |
| Privacy | No Google calls from `/dive/`; no analytics; sharing off by default |

## 5. Tests per stage
- Existing: `run_photo_backup.cjs` (31 pass on PR #19). `run_v6.cjs` / `run_v53_9_branding.cjs` already fail on base V53.10: fix or retire them in Stage 0 so CI means something.
- New (Playwright, headless): legacy-fixture load in both `/logbook/` and `/dive/` show identical dives/photo counts; restore of every old backup format; map shows all dive photos; SW cache isolation; offline launch of `/dive/`; manifest installability fields; network log for `/dive/` contains no Google hosts; onboarding fully skippable; Settings writes the same keys the old screens read; visual parity screenshots of `/logbook/` and `/divemap/`.

## 6. Decisions needed from the owner
1. Approve **same origin, `/dive/` path** for the standalone app (recommended) vs own domain later.
2. Integration branch: make V53.10 + PR #19 the new `development`?
3. App display name on the phone (proposal: "Pinkwhale Dive").
