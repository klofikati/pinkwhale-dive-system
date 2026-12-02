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
| `main` | Stable version. Changes only by a pull request that Ati approves. Never pushed to directly. |
| `development` | Active development. Merged into `main` only by an approved pull request, never by a direct push. |
| `V6-demo-centre` | Milestone branch for the demo dive-centre work (three-party dive consent, qualification checks, alternative dive suggestions, demo centre management). Merged into `development` by pull request. |
| `baseline-v52-production` | Exact copy of the live pinkwhaleclub.com site (1 Dec 2026). The rollback point. Never commit to it. |
| `baseline-v5` | ChatGPT development build V5 (2 Dec 2026). Never commit to it. |
| `claude-m1` | Claude's M1 build on V52, kept for reference. |

Flow: milestone branch -> pull request -> `development` -> tested on its Cloudflare preview -> pull request -> `main`.

Note: GitHub branch protection is not available for private repositories on the free plan, so these rules are kept by agreement (Claude and ChatGPT never push to `main` directly).

## Deployments

| Cloudflare Pages project | Source | Rule |
|---|---|---|
| `updated` | ZIP upload | **pinkwhaleclub.com production. Never connect it to this repository and never upload development builds to it.** Only after Ati says so. |
| `pwc-diver-dev` | ZIP upload | Manual test copies. |
| Git-connected test project | this repository | Builds every branch automatically (see settings below). |

### Settings for the Git-connected Cloudflare Pages project
- Production branch: `main`
- Preview branches: all non-production branches (so `development` and `V6-demo-centre` each get their own preview address)
- Framework preset: None
- Build command: *(leave empty)*
- Build output directory: `site`
- Root directory: *(leave empty)*

The website files live in `site/`, so the output directory must be `site` (not `public`).

## Hard limits

- Never overwrite production. Never change DNS or domains.
- Never delete, rename, version-bump or silently migrate the existing `pinkwhale-logbook` and `pinkwhale-map` browser databases.
- No paid services without Ati's approval. No passwords or keys in this repository.
