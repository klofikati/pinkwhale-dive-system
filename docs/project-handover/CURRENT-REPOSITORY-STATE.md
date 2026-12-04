# Current repository and development state

**Snapshot date:** 4 December 2026  
**Repository:** `klofikati/pinkwhale-dive-system`  
**Purpose:** Record what was actually visible through GitHub during this handover. Re-check before every implementation decision.

## 1. Repository metadata observed

- Default branch: `development`.
- Repository visibility reported by GitHub API: **public**.
- The existing `README.md` says “Private repository.” This is inconsistent with GitHub's current repository metadata. The owner should decide whether the repository should be private; do not change visibility without explicit instruction.
- GitHub repository API reported the repository updated/pushed on 4 December 2026.
- No Cloudflare deployment was independently verified in this audit.

## 2. Branches visible on 4 December 2026

The following branch names and heads were returned by GitHub. They are a dated snapshot, not a claim that each branch is current, tested or deployed.

| Branch | Head SHA (short) | Notes |
|---|---|---|
| `development` | `0aaf25a1` | Default branch at audit time. |
| `release/v53.9-modern-brand-offline` | `fb415882` | V53.9 preview branch; PR #16 open/draft at audit time. |
| `V6-demo-centre` | `9c0fb325` | Demo-centre milestone branch exists. |
| `architecture/separate-club-and-dive-system` | `4d10892b` | Architecture branch exists; inspect before reuse. |
| `baseline-v5` | `dc872479` | Historical baseline. |
| `baseline-v52-production` | `c3adb4a3` | Historical production snapshot branch. |
| `claude/project-thread-fynqid` | `ce6d020b` | Claude-created branch; inspect commits/files. |
| `claude/v53-brand` | `cfec3c53` | Older branding branch. |
| `claude-m1` | `19402ade` | M1 branch. |
| `feature/booking-preparation-workflow-v1` | `ebe7fe3d` | Feature branch exists. |
| `feature/centre-staff-finance-assets` | `05146e89` | Feature branch exists. |
| `feature/configurable-centre-operations` | `c26c182e` | Feature branch exists. |
| `feature/diver-identity-and-pricing-foundation` | `6ad9a9e7` | Feature branch exists. |
| `feature/diver-photo-cert-upload` | `80cabafe` | Feature branch exists; inspect relation to photo issue. |
| `feature/diver-profile-basics-i18n` | `71528e4f` | Feature branch exists. |
| `feature/role-based-onboarding` | `136f2996` | Feature branch exists. |
| `feature/shared-backend-foundation` | `9954601c` | Feature branch exists. |
| `feature/v54-booking-workflow` | `4112dba3` | Feature branch exists. |
| `feature/v54-profile-navigation` | `b332caf6` | Feature branch exists. |
| `feature/v54-profile-navigation-clean` | `9b2a051f` | Feature branch exists. |
| `feature/v54-profile-navigation-v53-3-brand` | `62393470` | Feature branch exists. |
| `main` | `dc872479` | Historical stable branch at audit time. |
| `release/v53-phone-preview` | `4286d618` | Historical preview branch. |

**Important:** Many branches have appeared since the earlier ChatGPT notes. Claude may have been working in newer branches. Before editing, compare the feature branches with `development`, identify dependencies and find the latest coherent integration baseline. Do not select a branch merely because its version number is higher.

## 3. PR #16 observed

- Title: `V53.9 preview — modern marine UI and optional personal branding`.
- URL: https://github.com/klofikati/pinkwhale-dive-system/pull/16
- State: open, draft, not merged at the time of the API check.
- Base: `development`.
- Head: `release/v53.9-modern-brand-offline`.
- Head SHA: `fb4158826644c87ed244f724766c2c19983d9377`.
- PR description says this is a preview based on the development data-safety foundation, with refined marine UI, optional local personal appearance settings, offline cache updates, isolated preview Worker configuration and CI checks.
- PR explicitly says centre workspace/branding, cloud sync, messaging, bookings/payments and live deployment are not included in that first pass.
- The PR description also says V53.8/V53.6/V53.7 ZIPs were not present in the repository and are not claimed to be merged.

Do not merge PR #16 without owner approval. Re-check its current state before relying on this snapshot.

## 4. Existing documentation already on development

These files were present:
- `README.md`
- `docs/PROJECT.md`
- `docs/DEVELOPMENT-RULES.md`
- `docs/ARCHITECTURE.md`
- `docs/MILESTONES.md`
- `docs/V6-INSPECTION-REPORT.md`
- `docs/reviews/`

Read these in addition to this handover. The existing docs contain important safety constraints and earlier architectural findings.

### Existing architecture notes (as of 2 Dec 2026)
The existing `docs/ARCHITECTURE.md` documents:
- static site, no framework/build step/backend in the then-current production snapshot;
- legacy IndexedDB databases `pinkwhale-logbook` v1 and `pinkwhale-map` v1;
- logbook store `kv` with key `db`, plus `photos`;
- map store `kv` with key `st`, plus `album` and `full`;
- logbook backup structure `{format:"pinkwhale-logbook", version:1, exported, settings, dives, photos}`;
- map backup structure `{format:"pinkwhale-map", version:1, exported, state, album, full}`;
- old data safety rule: do not delete, rename, write to or version-bump the legacy databases;
- target Diver app architecture in a separate `pwc-diver` IndexedDB.

These are existing documentation claims dated 2 Dec 2026. Confirm current code before treating them as current runtime truth.

### Existing development rules
`docs/DEVELOPMENT-RULES.md` says:
- production is Cloudflare Pages project `updated` / pinkwhaleclub.com;
- test builds go to `pwc-diver-dev`;
- never overwrite production;
- do not destroy or silently migrate legacy IndexedDB data;
- old backup formats remain importable;
- preserve offline behaviour and update service-worker cache version/file list;
- mobile-first tests at 360, 390, 768 and 1280 px;
- keep personal data private by default;
- no paid services without owner approval;
- report each milestone and rollback plan.

The repository README also describes a Git-connected test project. Cloudflare project configuration may have changed since the README was written. Verify actual current Cloudflare setup rather than assuming all descriptions remain current.

## 5. V53.9 implementation snapshot from earlier GitHub inspection

Files previously identified on `release/v53.9-modern-brand-offline`:
- `site/diver/v53.9-polish.css`
- `site/diver/branding.js`
- changes to `site/diver/index.html`
- changes to `site/sw.js`
- `.github/workflows/v53.9-preview.yml`
- `tests/run_v53_9_branding.cjs`
- `wrangler.jsonc`
- `site/V53.9-RELEASE-NOTES.txt`
- `docs/V53.9-CLOUDFLARE-GITHUB-PREVIEW.md`

Earlier intended behaviour:
- refined marine UI;
- system/light/dark mode;
- personal display name;
- accent colours;
- optional logo upload;
- local-only settings key `pwc_diver_brand_v1`;
- default Pinkwhale identity;
- no cloud or multi-device sync for personal branding settings;
- separate identity for future centre/instructor branding.

Earlier GitHub Actions runs included failures. A suspected workflow issue involved literal escaped `\n` text in YAML/shell blocks. Re-inspect current workflow and latest run; do not assume this diagnosis or CI status is still valid.

## 6. Cloudflare status — unverified

The owner reported that Claude helped upload/deploy the V53.9 preview and that the preview looked good. ChatGPT did not have independent access to the Cloudflare UI or deployment metadata.

Before relying on any preview, establish:
- exact Cloudflare account/project/Worker name;
- Pages versus Workers deployment type;
- connected repository and branch;
- exact deployed commit SHA;
- preview URL;
- whether it is isolated from PWC production;
- whether the current deployment has the latest code.

Do not change the production branch or deploy production. Do not assume the Cloudflare setup from an older instruction is still accurate.

## 7. Required next audit

1. Re-fetch branches, commits, open PRs and compare all relevant feature branches against `development`.
2. Inspect `claude/project-thread-fynqid` and all `feature/*` branches to learn what Claude has recently built.
3. Identify which branch has the latest coherent diver app and centre platform code; check whether features are independent or dependent.
4. Inspect current source and tests for logbook, map, diver profile, photos and backup/restore.
5. Verify current Cloudflare deployment and exact deployed commit with the owner/available integration.
6. Produce a feature inventory: implemented and tested / implemented but untested / prototype / planned / broken / unknown.
7. Recommend a safe integration sequence. Do not merge or deploy until the owner approves.
