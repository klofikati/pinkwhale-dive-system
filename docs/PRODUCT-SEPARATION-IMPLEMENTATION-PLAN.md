# Product separation — implementation map

## Why this map exists

The product-boundary decision is approved as the development direction, but the current repository still contains a combined experience. This document maps the transition without moving files or changing any live deployment.

## What the repository currently contains

Based on the development branch inspected for this plan:

- `site/index.html` is the Pinkwhale Club public homepage and uses the Pinkwhale Club title, canonical URL and navigation.
- `site/diver/index.html` is currently branded "Pinkwhale Club" / "DIVER SPACE".
- The diver role-home currently includes both individual diver features and dive-centre operations.
- Centre operations and centre pricing are loaded into the same diver application shell.
- The existing logbook is at `/logbook/` and the dive map at `/divemap/`.
- Existing local browser databases and keys are documented in `docs/ARCHITECTURE.md`; they must not be renamed, deleted or silently migrated.
- The current backend is a separate development Worker foundation, not a deployed service.

This means the product separation is not yet reflected in the code or user interface. The documentation PR records the target direction only.

## Target product experiences

### Pinkwhale Club website

Keep the existing public Club website and its content, mission, community, projects, environmental work and public pages.

Keep clear access to the individual diver tools that the owner wants to retain as part of the Club ecosystem:
- Personal logbook.
- Dive map.
- Personal diver profile / diver app entry point.

The Club website must not show dive-centre finance, staff management, customer operations or centre administration as Club features.

### Pinkwhale Dive System website and application

Create a separate professional product website and app entry point with its own brand presentation and navigation.

The Dive System should provide:
- Individual diver access to the personal diver app/logbook.
- Dive-centre registration and workspace.
- Staff and professional workspaces.
- Customer requests, quotations, bookings and communications.
- Centre operations, equipment, finance and reporting.
- Agency-neutral training and certification workflows.

The professional product must feel independent of the Club's promotional website, even though the products are related.

## Shared app and data strategy

Do not fork the diver's data model into two incompatible copies.

The preferred long-term model is:
- One diver account and personal profile.
- One diver-owned logbook/history.
- Separate Club and Dive System front ends/entry points.
- Centre and association workspaces protected by separate role and membership permissions.
- Shared API services where appropriate.
- Explicit consent for sharing diver information with a centre.

The same web app can be linked from both websites. If it is deployed under separate origins, browser-local storage is not automatically shared between them. Account-backed sync must be implemented and tested before promising that a diver's data follows them between domains.

## Recommended migration sequence

1. **Keep the current development branch intact.** Do not remove the centre features or change the Club production website.
2. **Separate presentation first.** Define the Dive System shell, product name, navigation and entry page independently from the Pinkwhale Club public shell.
3. **Separate routes and modules.** Move or mount centre workspace features under a dedicated Dive System route/application entry point, while preserving the personal diver experience.
4. **Preserve existing data.** Keep legacy logbook/map IndexedDB names, versions, backup formats and local profile data compatible. Any migration must be explicit, reversible and tested against copies.
5. **Establish shared identity.** Select an identity provider only after the documented privacy/cost proof of concept. Support email/password and optional passkeys; no mandatory Google identity.
6. **Connect data with permission boundaries.** The diver app remains personal-data owner; centre access is scoped to explicit business relationships and purposes.
7. **Create separate deployment previews.** One preview for Club and one for Dive System. Verify both independently before any production change.
8. **Release only with explicit approval.** Do not change Pinkwhale Club production DNS, Pages project, routes or files without the owner's direct approval.

## Deployment model options still to decide

### Option A — separate public websites, shared app hosted by Dive System

Pinkwhale Club links to the diver app and map/logbook experience hosted on the Dive System application domain. This is the cleanest separation and avoids maintaining two copies of the app, but it changes the app's visible domain and requires account-backed sync for cross-device continuity.

### Option B — separate public websites, diver app deployed on both origins

The same diver-app code is deployed to the Club and Dive System domains. This can preserve a Club-branded entry point, but local browser storage is isolated by domain and the deployments must remain version-compatible. Account-backed sync is still needed for continuity.

### Option C — separate Club tools and full Dive System app

The Club keeps the existing logbook and map as its own tools, while Dive System has a distinct diver app and centre system. This gives the strongest separation but risks duplicate experiences and fragmented personal data unless both use the same account and data APIs.

No option is selected in this document. The owner should choose the intended experience before any route/domain migration is implemented.

## Acceptance checks before implementation is considered complete

- Pinkwhale Club public pages retain their current content and identity.
- No centre-management interface appears as part of the Club public product.
- Dive System has its own landing page, navigation and clear professional positioning.
- A diver can reach their personal logbook/profile from the Club website and from the Dive System website.
- The same diver identity is used across both entry points after account sync is available.
- Existing local logbook and map data remain intact.
- Centre membership does not grant unrestricted access to a diver's private records.
- Both products have separate development previews.
- No production deployment is changed without explicit approval.
