# Diver identity and centre pricing foundation

## Public diver identity: server reservation is mandatory

The current profile is local-first and has no shared identity service. A nickname + favourite marine animal can make the public identifier memorable, but neither a local random generator nor a browser-side uniqueness check can guarantee global uniqueness.

Target model:
- Keep an immutable, opaque internal account UUID as the primary key. Never expose it as the public diver code.
- Store a user-selected display name/nickname and favourite marine animal as profile preferences; neither is an identity credential.
- Generate a readable candidate such as `KAT-MANTA-REEF-27` (format to be user-tested). Avoid requiring a legal name in the public ID.
- Reserve candidate codes atomically in a central database with a UNIQUE constraint / transactional insert. If a collision occurs, generate another candidate and retry.
- Do not display a code as verified/issued until the reservation transaction succeeds. If offline, show “ID reservation pending” and retry on reconnect.
- Never recycle a retired public code; maintain a permanent reservation/tombstone.
- QR codes should resolve the public code through an authenticated API and reveal only the fields the diver has explicitly shared.
- Provide a “change public ID” process with old-code redirect/tombstone and audit history.

Suggested server record: `diver_accounts(internal_uuid PK, public_code UNIQUE NOT NULL, display_name, favourite_marine_animal, created_at, status)`.

## Centre catalogue and customer menu

The prototype module `site/diver/centre-pricing.js` adds a centre-side price catalogue and a customer-selection preview:
- Centre can add activities/products, category, description, unit price and currency.
- Optional percentage discount applies to the selected menu.
- Customer preview supports quantities, subtotal, discount and estimated total.
- Customer can add a note and prepare a selection summary for the centre.
- Summary explicitly says this is a request, not a confirmed booking.

Current limitation: prototype catalogue and selections are stored in localStorage on the same browser. Share prepares a text summary via the native share sheet or clipboard; it does not persist or deliver a live quote across accounts/devices.

## Production data model / workflow required next

- `centre_catalogue_items(id, centre_id, name, category, description, currency, unit_price, active, updated_at)`
- `centre_price_lists(id, centre_id, title, currency, discount_type, discount_value, valid_from, valid_until, status)`
- `price_list_items(price_list_id, catalogue_item_id, price_override, optional)`
- `customer_quotes(id, centre_id, diver_account_id, status, expires_at, created_by, created_at)`
- `customer_quote_items(quote_id, item_id, quantity, unit_price_snapshot, line_total)`
- `quote_messages(id, quote_id, sender_account_id, body, created_at)`

Server calculates totals from trusted price snapshots; never trust client-submitted totals. A customer selection creates a quote/request, not a booking. Centre confirms availability and final terms separately. Payment is a later separate step. Enforce centre membership, customer ownership, consent, audit events, expiry and rate limits on the backend.
