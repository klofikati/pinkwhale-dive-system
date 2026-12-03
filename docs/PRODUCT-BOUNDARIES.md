# Product boundaries: Pinkwhale Club and Pinkwhale Dive System

## Decision

Pinkwhale Club and Pinkwhale Dive System are related products, not one combined website or one combined user experience.

They may share carefully selected backend services, but each product has its own purpose, navigation, presentation, onboarding and release lifecycle.

This decision is architectural guidance for development. It does not create domains, deploy services, change DNS, or modify the Pinkwhale Club production website.

## Product A — Pinkwhale Club

Pinkwhale Club remains the original community and public-facing brand. Its website continues to explain the Club's mission, community, education, environmental work, projects and activities.

The Club website may link to or offer access to the individual diver experience, including:
- Personal diver profile and logbook.
- Dive map, dive-site information and marine-life sightings.
- Personal dive history and certification records.
- A clear link to the separate Pinkwhale Dive System where appropriate.

The Club website must not become the navigation shell for dive-centre operations.

## Product B — Pinkwhale Dive System

Pinkwhale Dive System is a distinct product for individual divers and diving businesses. It has its own product website, app experience, onboarding and documentation.

Its professional workspace may include:
- Dive-centre profile, services and departments.
- Staff and instructor workspace.
- Trips, operational tasks and readiness checklists.
- Customer requests, bookings and communications.
- Price catalogues, quotations and payment status.
- Equipment and asset records.
- Agency-neutral training and certification data.

The professional product must clearly distinguish operational task assignment from qualification verification and safety approval. A completed checklist is not a dive safety clearance.

## Shared identity, separate experiences

The products should use one account identity where this is useful to the person. A diver should not need duplicate accounts merely because they use both products or have multiple roles.

The same account can have separate roles and workspaces, for example:
- Individual diver.
- Dive professional.
- Dive-centre staff or owner.
- Diving association representative.

A role grants access only to the relevant workspace and permissions. It does not grant ownership of another person's diver profile or logbook.

The two front ends may be hosted separately and use separate release/deployment pipelines. They may call a shared API, but the API must enforce permissions independently of the front-end interface.

No production domain, DNS record, Pages project or existing Pinkwhale Club deployment may be changed as part of this architecture work.

## Data ownership and sharing

- The diver controls their personal profile, certifications, logbook and dive history.
- A centre receives only the data required for a specific relationship or service, subject to clear user consent and applicable law.
- Centre access should be purpose-limited, time-limited where appropriate, auditable and revocable for future access.
- A centre must not automatically receive a diver's complete profile or medical details simply because the diver creates an account or requests a price list.
- Public diver IDs are identifiers, not authentication secrets. Internal account IDs must remain private.
- A centre's operational records remain separate from the diver's personal logbook.

## Sensitive information security requirements

Medical and other sensitive personal details require stronger protection than ordinary profile fields.

Before any real sensitive data is stored:
1. Encrypt traffic in transit and stored data at rest.
2. Define key management and access boundaries; do not rely on obscuring fields in the UI.
3. Require fresh authentication (step-up authentication) before displaying or changing protected information.
4. Support device passkeys where available, with a secure fallback such as password re-entry.
5. Keep sharing off by default and request specific consent for each relevant purpose.
6. Record access and sharing events in an audit trail.
7. Provide a way to revoke future access and correct or delete data where legally appropriate.
8. Minimise what is collected and define retention periods.

A device biometric (fingerprint or face unlock) must be handled by the device's operating system through a passkey or secure local authentication mechanism. The app must never collect or store biometric templates.

An optional app PIN may be offered as a convenience lock, but it must not replace strong account authentication or server-side authorisation. A PIN alone must not unlock server-held sensitive records.

Do not enter real medical, identity or payment data into the current local prototype. The current backend branch is a foundation only; it is not a live secure medical-data service.

## Authentication direction — provider not selected

Preferred user experience:
- Email address plus password as a familiar sign-in method.
- Passkey as an optional, simpler sign-in method using fingerprint, face recognition or device PIN when supported.
- Account recovery that does not depend on Google.
- Step-up authentication before sensitive-data access.

The implementation should use open, documented standards (OIDC/WebAuthn or equivalent) and avoid a mandatory Google account or Google sign-in dependency.

No identity provider is approved or configured yet. Before choosing one, compare privacy, data residency, exportability, passkey support, email delivery, recovery, free-tier limits, long-term cost and vendor lock-in. Do not select a provider or incur paid costs without the owner's approval.

## Deployment boundaries

- Pinkwhale Club production remains untouched.
- The existing diver app/logbook/map can continue to be developed and previewed independently.
- Pinkwhale Dive System gets its own development preview and, later, its own production deployment.
- The shared API is a separate service with its own configuration and database.
- Development and production databases, credentials, origins and API environments must be separated.
- No production custom domain or route may be added without explicit approval.

## Delivery sequence

1. Preserve and document the product boundary (this decision).
2. Review the current app structure and identify which diver features belong in the individual diver product versus the centre platform.
3. Define shared account, role, consent and permission contracts.
4. Compare privacy-respecting authentication options; obtain approval before provider setup.
5. Implement sign-in, recovery and passkeys in a development-only environment.
6. Implement step-up authentication and protected-data access controls before storing real sensitive data.
7. Connect the diver app and centre product to shared identity with explicit, scoped permissions.
8. Add centre APIs and workflows incrementally.
9. Test both product experiences independently before any production release.

## Current implementation status

This document records the intended architecture; it does not claim that these capabilities are already implemented.

At the time of this decision:
- The existing Club website and production deployment have not been changed by this work.
- The shared API branch contains an early Cloudflare Worker/D1 foundation and generic OIDC token verification.
- No identity provider has been selected or configured.
- No login UI, passkey flow, step-up authentication or sensitive-data vault is implemented.
- No D1 database migration has been applied and no API Worker has been deployed.
