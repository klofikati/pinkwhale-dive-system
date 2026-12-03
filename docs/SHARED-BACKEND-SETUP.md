# Shared backend foundation — setup and security

## What exists in this milestone

- A separate Cloudflare Worker API entry point at `worker/index.js`; it does not change the existing static-site Worker or production Pages project.
- D1 migration `migrations/0001_shared_backend.sql` for accounts, diver profiles, permanent public IDs, centre membership, catalogue/price lists, quote requests/items/messages and audit records.
- API health endpoint: `GET /api/v1/health`.
- Authenticated account endpoint: `GET /api/v1/me`.
- Authenticated public diver ID reservation: `POST /api/v1/diver-id` with `{ "displayName": "...", "favouriteAnimal": "..." }`.
- JWT verification uses standard OIDC RS256 signing keys, issuer, audience and expiry checks.
- Public ID candidate is nickname + favourite animal + REEF + random suffix. A database UNIQUE constraint and permanent reservation row prevent duplicate codes; collisions retry. Internal account UUID remains private.
- Schema foundations for centre catalogue and quote workflow; these endpoints are not implemented in this milestone.

## Required Cloudflare setup (not performed by this code change)

1. Create a new D1 database named `pinkwhale-dive-dev` in the Cloudflare dashboard.
2. Copy its database ID into a local copy of `wrangler.backend.template.jsonc`; never commit credentials or secrets.
3. Choose an OIDC identity provider that supports RS256 JWTs and JWKS. Configure `JWT_ISSUER`, `JWT_AUDIENCE`, and `JWKS_URL` to match that provider. Do not use an ID token from an arbitrary client; the API validates issuer, audience, signature and expiry.
4. Configure `ALLOWED_ORIGINS` with the exact development app origin only.
5. Apply migration with Wrangler: `npx wrangler d1 migrations apply pinkwhale-dive-dev --remote --config wrangler.backend.jsonc`.
6. Deploy only the separate API Worker: `npx wrangler deploy --config wrangler.backend.jsonc`.

The template deliberately contains placeholders and is not deployable until D1 and OIDC values are supplied. No production domain or route is configured.

## API

### Health
`GET /api/v1/health` — public service health only.

### Current account
`GET /api/v1/me` — requires `Authorization: Bearer <OIDC access token>`; returns internal account ID and diver profile/public ID if already issued.

### Reserve memorable public diver ID
`POST /api/v1/diver-id` — requires OIDC bearer token and JSON:
```json
{ "displayName": "Kati", "favouriteAnimal": "Manta Ray" }
```
The display name is a chosen nickname, not a required legal name. The API returns the same code on repeat requests. A code is issued only after D1 reserves it under a global UNIQUE constraint. Public IDs are never recycled.

## Not yet implemented

- User registration/sign-in UI and the selected identity provider integration.
- Centre creation/member invites and permission management.
- Catalogue and price-list APIs, customer quote submission, messaging and centre notifications.
- Rate limiting, abuse monitoring, data export/deletion workflows, formal privacy notice and production security review.
- Front-end connection to the API.

Do not enter real personal, medical or payment data. This is a development foundation, not a live account service.
