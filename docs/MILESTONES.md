# Phase 1 milestones

Each milestone: pull request into `development`, deployed to `pwc-diver-dev` only, then a report.

| # | Milestone | Ati can test |
|---|---|---|
| M0 | Baseline locked (branch `baseline-v52-production`), fake test backups, automatic browser tests | Nothing visible |
| M1 | `pwc-diver` database, read-only readers for logbook and map, safety copy, "found X dives" screen | Dive count matches the logbook |
| M2 | Profile, emergency contact, Diver ID, import of the earlier profile (with a kept copy) | Fill in and reload |
| M3 | Certifications: chronological list, agency filter, card photos, honest statuses, diver knowledge summary | Add PADI, SDI, SSI cards |
| M4 | Diving history and statistics from the logbook | Numbers match the logbook |
| M5 | Equipment and gear sets, service reminders | Add gear |
| M6 | Medical information and personal documents with passcode lock | Lock and unlock |
| M7 | Privacy settings and shareable diver card (QR / print) | Share only what is ticked |
| M8 | One combined backup and restore, old formats, reminders | Restore on another phone |
| M9 | Offline update, tile cache limit, full test on phones | Use in airplane mode |
| M10 | Release candidate ZIP (under 25 MB) | Final check before production |

## Status (2 Dec 2026)
- M0 and M1 built by Claude (75 automatic tests pass) on branch `claude-m1`, not merged; pending Ati's choice of which build continues.
- V5 (ChatGPT) is on `main` (frozen copy: branch `baseline-v5`). Review: `docs/reviews/V5-review.md`.

## Milestone report template
- What was built
- Files changed
- What works
- What is not implemented
- What was tested
- What Ati should test
- How to roll back
