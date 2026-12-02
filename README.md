# Pinkwhale Dive System

An international diving platform from Pinkwhale Club, starting with the individual diver and growing into a full dive-centre platform.

**Private repository.** Shared by Claude and ChatGPT so both work from the same code.

## Repository layout

| Path | What it is |
|---|---|
| `site/` | The complete static website, ready for Cloudflare Pages Direct Upload (upload the *contents* of this folder) |
| `docs/PROJECT.md` | Master project description: what we are building, all four phases |
| `docs/DEVELOPMENT-RULES.md` | Rules every change must follow (read before coding) |
| `docs/ARCHITECTURE.md` | How the current site, logbook, map and storage work, and the data-safety rules |
| `docs/MILESTONES.md` | Phase 1 milestone plan and the report template for each milestone |
| `docs/reviews/` | Reviews of delivered builds |

## Branches

| Name | Meaning |
|---|---|
| `main` | Reviewed, accepted state. Never deployed to production without Ati's approval. |
| `development` | Day-to-day work. Each milestone is a pull request into `development`. |
| `baseline-v52-production` | Exact copy of the live pinkwhaleclub.com site (1 Dec 2026). The rollback point. Do not commit to it. |
| `baseline-v5` | ChatGPT development build V5 (2 Dec 2026). Do not commit to it. |

## Deployments

| Cloudflare Pages project | Domain | Rule |
|---|---|---|
| `updated` | pinkwhaleclub.com | **Production. Never upload development builds here.** Only after Ati says so. |
| `pwc-diver-dev` | *.pages.dev | Test copy for every milestone. |

## Hard limits

- Never overwrite production. Never change DNS or domains.
- Never delete, rename, version-bump or silently migrate the existing `pinkwhale-logbook` and `pinkwhale-map` browser databases.
- No paid services without Ati's approval. No passwords or keys in this repository.
