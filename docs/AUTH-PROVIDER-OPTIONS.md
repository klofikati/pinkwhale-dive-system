# Authentication provider options — research, not a selection

Research checked 2 December 2026 against official product documentation and pricing pages. This is a shortlist for architecture planning, not an approval to create accounts, deploy a service or incur costs.

## Requirements

- No mandatory Google account or Google social sign-in.
- Email/password sign-in and account recovery.
- Optional passkeys using device biometrics or device PIN through WebAuthn.
- OIDC-compatible tokens for the existing API.
- Ability to use the same account across the diver and dive-centre products.
- Clear separation between account identity and application permissions.
- EU data-location options or self-hosting under our control.
- Transparent free-tier limits, operating costs and migration/export options.
- Support for fresh authentication before sensitive-data access.

## Shortlist

### authentik — self-hosted, open source

Official sources:
- Pricing / open-source edition: https://goauthentik.io/pricing/
- WebAuthn / passkeys: https://docs.goauthentik.io/add-secure-apps/flows-stages/stages/authenticator_webauthn/
- Identification and passkey autofill: https://docs.goauthentik.io/add-secure-apps/flows-stages/stages/identification/

Strengths:
- Open-source self-hosted edition supports OIDC and other identity protocols.
- Official documentation describes password stages, WebAuthn/FIDO2 passkeys, platform authenticators such as Face ID/Touch ID/Windows Hello, and passkey autofill.
- Identity service can be operated on infrastructure selected by the project owner.

Trade-offs:
- We must operate, secure, monitor, back up and update the identity server.
- Email delivery requires a configured email provider or SMTP service.
- Hosting, backups, email delivery and maintenance have real costs even if the software licence is free.
- We must test whether its administration and user flows fit a consumer diver app and multi-tenant centre product without excessive custom work.

### Logto — self-hosted open source or managed cloud

Official sources:
- Self-hosted plans: https://logto.io/pricing/self-hosted
- Cloud pricing and feature comparison: https://logto.io/pricing/

Strengths:
- Self-hosted OSS Community is listed as free, open source, with authentication and authorization, unlimited users/applications, and identity data on infrastructure we operate.
- Managed cloud offers a free tier listed at up to 50,000 monthly active users.
- OIDC-oriented developer product and multi-application identity model.

Trade-offs:
- Self-hosting still requires infrastructure, operations, security updates, backups and email delivery.
- The current cloud pricing page lists passkey sign-in on Pro, not Free; Pro starts at US$24/month, with additional features/add-ons potentially affecting total cost.
- Confirm passkey availability and feature parity for the exact self-hosted OSS release before selecting it.
- Managed cloud means evaluating region/data-residency, terms, export and vendor dependence.

### ZITADEL — managed cloud or enterprise self-hosted

Official sources:
- Pricing: https://zitadel.com/pricing/
- Passkeys: https://zitadel.com/docs/concepts/features/passkeys
- Self-service and account security: https://zitadel.com/docs/concepts/features/selfservice

Strengths:
- OIDC, password sign-in, passkeys and user self-service are documented.
- Free managed plan lists EU, US, Switzerland and Australia data-residency options.
- First-class organisation/multi-tenant concepts.

Trade-offs:
- Free managed plan currently lists 100 daily active users; Pro starts at US$100/month.
- Self-hosted enterprise pricing is custom, not a simple free self-hosted option.
- Confirm actual data region, operational model and plan requirements before use.

## Preliminary direction

For maximum control and a low software-licence cost, authentik and Logto self-hosted deserve a hands-on comparison. For minimum infrastructure administration, managed Logto or ZITADEL may be easier but introduce plan limits, recurring costs and provider/data-location considerations.

No provider is selected in this document.

## Recommended proof of concept

Before connecting a provider to real users:
1. Run a development-only instance with test accounts and no real personal or medical data.
2. Test email/password registration, verification, login, reset and recovery.
3. Enrol a passkey on Android and a second device; test login, lost-device recovery and passkey removal.
4. Test OIDC issuer, audience, JWKS rotation, token expiry, logout and session revocation against the existing API.
5. Test separate client applications for the diver experience and centre workspace with one shared identity.
6. Confirm the provider cannot grant centre access by itself; application-side membership and permissions must decide access.
7. Record hosting, backups, email delivery, domain and maintenance costs.
8. Review data export, deletion, privacy terms, EU data location and migration path.

## Important security boundary

A successful login is not permission to read every profile field. Sensitive medical records need separate application-level authorization, fresh authentication, audited access, data minimisation and explicit consent. Device biometrics must remain inside the device's passkey/WebAuthn authenticator; the app must not collect biometric templates.

This provider shortlist does not replace a security review or GDPR assessment. Do not store real medical data until the complete storage, key-management, access-control, incident-response and retention design has been reviewed.
