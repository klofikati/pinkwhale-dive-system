# Pinkwhale Dive System

An international diving platform from Pinkwhale Club, starting with the individual diver and growing into a full dive-centre platform.

**Collaboration:** Shared project context for the owner, Claude and ChatGPT. GitHub currently reports this repository as **public**; the owner should consciously confirm that this visibility is intended before adding sensitive material. Never commit secrets, personal data, private standards documents or customer records.

## Start here — project handover

The consolidated product requirements and collaboration instructions are in [START-HERE-FOR-CLAUDE](docs/project-handover/START-HERE-FOR-CLAUDE.md).

Read the complete handover folder before planning new work:
- MASTER-PROJECT-BRIEF.md — product vision, modules, requirements and non-negotiable rules.
- CURRENT-REPOSITORY-STATE.md — dated GitHub branch/PR snapshot and items to verify.
- PHOTO-BACKUP-INVESTIGATION.md — active multi-photo and cross-device backup defect.
- COLLABORATION-AND-DELIVERY.md — workflow for Claude, ChatGPT and the owner.

## Existing project documentation

| Path | What it is |
|---|---|
| `site/` | Static website/app source. Inspect current deployment config before assuming how it is published. |
| `docs/PROJECT.md` | Earlier master project description and four-phase direction. |
| `docs/DEVELOPMENT-RULES.md` | Mandatory safety and development rules. Read before coding. |
| `docs/ARCHITECTURE.md` | Earlier description of the site, logbook, map, storage and target diver architecture. Verify against current code. |
| `docs/MILESTONES.md` | Phase 1 milestone plan and report template. |
| `docs/V6-INSPECTION-REPORT.md` | Earlier V6 inspection report. |
| `docs/reviews/` | Reviews of delivered builds. |
| `docs/project-handover/` | Consolidated current product and Claude handover documents. |

## Branches and release discipline

The default branch observed during the 4 Dec 2026 audit was `development`. Branch names and statuses change; see the dated snapshot in `docs/project-handover/CURRENT-REPOSITORY-STATE.md`.

Rules:
- Work on a dedicated feature/milestone branch.
- Open a pull request into `development`.
- Never push directly to `main` or a production branch.
- Do not merge without the owner's explicit approval.
- Test a preview before considering production.
- Keep the live Pinkwhale Club website separate from Dive System development.
- Never deploy a documentation-only branch as an application release.

## Deployments

Older project notes refer to Cloudflare Pages projects `updated` (PWC production) and `pwc-diver-dev` (test copies), plus a Git-connected test project. Later work also introduced an isolated Cloudflare Workers preview configuration. These notes may be stale: verify the actual Cloudflare project, deployment type, connected branch and deployed commit before taking action.

**Production rule:** `updated` / pinkwhaleclub.com is the live PWC website according to earlier project documentation. Never connect it to this repository or upload development builds to it. Production changes require the owner's explicit approval.

## Hard limits

- Never overwrite production. Never change DNS or domains.
- Never delete, rename, version-bump or silently migrate the existing `pinkwhale-logbook` and `pinkwhale-map` browser databases.
- Old backup formats must remain importable.
- Preserve offline functionality and existing user data.
- No paid services without the owner's approval.
- No passwords, API keys, customer records or private documents in this repository.
