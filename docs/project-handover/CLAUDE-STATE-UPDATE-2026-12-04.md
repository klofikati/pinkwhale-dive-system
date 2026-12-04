# Claude state update — 4 December 2026

Added by Claude after reading this handover. It corrects/extends `CURRENT-REPOSITORY-STATE.md`; nothing in the other files was changed.

## Which build is current

- **Current integration build: V53.10** on branch `claude/project-thread-fynqid`, commit `ce6d020`.
  V53.10 = V53.6 diver app + the V53.9 "Look & branding" tab (`site/diver/branding.js`, `branding.css`, local key `pwc_diver_brand_v1`, uses the site-wide `pwc-theme` for light/dark).
- **V53.9 (`release/v53.9-modern-brand-offline`, PR #16) was built from the old V6 `development` branch, not from V53.6.** It lacks all V53.x work: dive-centre/onboarding pages, profile avatar button on logbook/map, certification photos + OCR, kit checklist, day-first date setting, site-wide auto light/dark, brand colours/fonts. Do not use V53.9 as a base. Its only new parts (branding tab, polish CSS) are already ported into V53.10.
- **V53.2 to V53.6 exist in GitHub**: branch `claude/v53-brand`, PR #11 (V53.6 = `cfec3c5`). The V53.6 ZIP matches that branch.

## Version history (diver app)

| Version | Where | Notes |
|---|---|---|
| V52 | `baseline-v52-production` | Original live site snapshot (1 Dec). |
| V5 / V6 | `main` / `development` | ChatGPT V5, Claude V6 fixes (2 Dec). |
| V6 demo centre | `V6-demo-centre`, PR #1 | Three-party acknowledgement demo. |
| V7–V13, backend, architecture | PRs #2–#9 | ChatGPT stacked chain (3 Dec), drafts. |
| V53 | `release/v53-phone-preview`, PR #10 | Phone preview built on the chain. |
| V53.2–V53.6 | `claude/v53-brand`, PR #11 | Brand colours/fonts, avatar button, date format, cert photos/OCR, kit, text size, auto dark mode. V53.2 confirmed uploaded live by the owner on 3 Dec; later uploads unverified. |
| V54 branches | PRs #12–#15 | Profile navigation / booking workflow; not yet compared with V53.10. |
| V53.9 | PR #16 | Branding preview on the V6 base (see above). |
| **V53.10** | `claude/project-thread-fynqid` | **Current.** V53.6 + V53.9 branding. No PR yet. |

## Deployment facts known to Claude

- Live pinkwhaleclub.com = Cloudflare **Pages** project `updated`, deployed by the owner uploading ZIPs manually (not Git-connected).
- The repo is connected to a separate Cloudflare **Workers Builds** project `pinkwhale-dive-system`; its builds have failed so far and the logs are only visible in the owner's dashboard. Previews have been shown via private Claude artifacts instead.

## Open points for the owner

- GitHub reports this repository as **public**, while README and earlier notes say private. Owner decides.
- The photo/backup defect (`PHOTO-BACKUP-INVESTIGATION.md`) should be investigated on V53.10, the current build.
