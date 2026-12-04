# Pinkwhale Dive System — start here

This folder is the consolidated project handover for Claude, ChatGPT and the project owner. Read this file first, then the linked documents before planning or changing code.

## Read in this order

1. [Master project brief](MASTER-PROJECT-BRIEF.md) — product vision, modules, business direction, agency neutrality and non-negotiable requirements.
2. [Current repository and development state](CURRENT-REPOSITORY-STATE.md) — facts observed in GitHub on 4 December 2026, branch inventory and items requiring verification.
3. [Photo, multi-image and backup issue](PHOTO-BACKUP-INVESTIGATION.md) — the owner's latest reproducible issue and acceptance criteria.
4. [Collaboration and delivery rules](COLLABORATION-AND-DELIVERY.md) — how ChatGPT, Claude and the owner work together and how to report changes.
5. [Claude state update, 4 Dec](CLAUDE-STATE-UPDATE-2026-12-04.md) — which build is current (V53.10) and version history.

## Existing project documents — read these too

These files already exist in `docs/` on the `development` branch and remain important:
- `docs/PROJECT.md`
- `docs/DEVELOPMENT-RULES.md`
- `docs/ARCHITECTURE.md`
- `docs/MILESTONES.md`
- `docs/V6-INSPECTION-REPORT.md`
- `docs/reviews/`

Do not silently replace or contradict them. If this handover identifies a difference, inspect the code and current deployment, then propose a deliberate documentation reconciliation.

## Critical safety instruction

This documentation branch is not an application release. Do not merge it automatically. Do not deploy it. Do not modify `main`, production, the live Pinkwhale Club website, DNS, or production Cloudflare resources. Do not make destructive data changes.

## Current immediate priority

Before building new features, audit the latest code and reproduce/fix the logbook photo portability problem:
- one dive currently appears to accept only one photo;
- new photos visible on the laptop after reopening a dive did not appear after exporting/importing the logbook JSON to another device;
- older dive photos did transfer;
- restore confirmation reports new dive count but not photo count.

See [PHOTO-BACKUP-INVESTIGATION.md](PHOTO-BACKUP-INVESTIGATION.md). Do not assume the older V53.6 ZIP exactly matches current GitHub code.

## How to keep this handover current

After each meaningful milestone, update the relevant documentation with:
- date;
- branch and exact commit SHA;
- changed files;
- tests run and results;
- what is implemented versus prototype/planned;
- deployment target and deployed commit, if any;
- known limitations and rollback instructions.

The codebase and verified deployment are the implementation source of truth. This folder is the product/decision handover, not a substitute for code inspection.
