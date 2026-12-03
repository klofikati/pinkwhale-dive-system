-- PWC shared backend foundation. Apply with: wrangler d1 migrations apply pinkwhale-dive-dev --remote
-- Public diver codes are permanent and globally unique. Never delete/recycle rows in diver_public_ids.

CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  auth_issuer TEXT NOT NULL,
  auth_subject TEXT NOT NULL,
  email TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(auth_issuer, auth_subject)
);

CREATE TABLE IF NOT EXISTS diver_profiles (
  account_id TEXT PRIMARY KEY REFERENCES accounts(id),
  display_name TEXT NOT NULL,
  favourite_animal TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS diver_public_ids (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL UNIQUE REFERENCES accounts(id),
  public_code TEXT NOT NULL COLLATE NOCASE UNIQUE,
  issued_at TEXT NOT NULL,
  retired_at TEXT,
  replaced_by TEXT REFERENCES diver_public_ids(id)
);
CREATE INDEX IF NOT EXISTS idx_diver_public_ids_code ON diver_public_ids(public_code);

CREATE TABLE IF NOT EXISTS centres (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  country_code TEXT,
  created_by TEXT NOT NULL REFERENCES accounts(id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS centre_memberships (
  centre_id TEXT NOT NULL REFERENCES centres(id),
  account_id TEXT NOT NULL REFERENCES accounts(id),
  role TEXT NOT NULL CHECK(role IN ('owner','manager','staff')),
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('invited','active','suspended')),
  created_at TEXT NOT NULL,
  PRIMARY KEY(centre_id, account_id)
);

CREATE TABLE IF NOT EXISTS catalogue_items (
  id TEXT PRIMARY KEY,
  centre_id TEXT NOT NULL REFERENCES centres(id),
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  currency TEXT NOT NULL,
  unit_price_minor INTEGER NOT NULL CHECK(unit_price_minor >= 0),
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_catalogue_centre_active ON catalogue_items(centre_id, active);

CREATE TABLE IF NOT EXISTS price_lists (
  id TEXT PRIMARY KEY,
  centre_id TEXT NOT NULL REFERENCES centres(id),
  title TEXT NOT NULL,
  currency TEXT NOT NULL,
  discount_percent INTEGER NOT NULL DEFAULT 0 CHECK(discount_percent BETWEEN 0 AND 100),
  share_token_hash TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('draft','active','expired','disabled')),
  expires_at TEXT,
  created_by TEXT NOT NULL REFERENCES accounts(id),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS price_list_items (
  price_list_id TEXT NOT NULL REFERENCES price_lists(id),
  catalogue_item_id TEXT NOT NULL REFERENCES catalogue_items(id),
  price_override_minor INTEGER CHECK(price_override_minor IS NULL OR price_override_minor >= 0),
  PRIMARY KEY(price_list_id, catalogue_item_id)
);

CREATE TABLE IF NOT EXISTS quote_requests (
  id TEXT PRIMARY KEY,
  centre_id TEXT NOT NULL REFERENCES centres(id),
  price_list_id TEXT REFERENCES price_lists(id),
  diver_account_id TEXT NOT NULL REFERENCES accounts(id),
  currency TEXT NOT NULL,
  subtotal_minor INTEGER NOT NULL CHECK(subtotal_minor >= 0),
  discount_minor INTEGER NOT NULL CHECK(discount_minor >= 0),
  total_minor INTEGER NOT NULL CHECK(total_minor >= 0),
  customer_message TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','reviewing','accepted','declined','withdrawn','expired')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_quotes_centre_status ON quote_requests(centre_id, status, created_at);
CREATE INDEX IF NOT EXISTS idx_quotes_diver ON quote_requests(diver_account_id, created_at);

CREATE TABLE IF NOT EXISTS quote_items (
  id TEXT PRIMARY KEY,
  quote_id TEXT NOT NULL REFERENCES quote_requests(id),
  catalogue_item_id TEXT REFERENCES catalogue_items(id),
  item_name_snapshot TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 99),
  unit_price_minor INTEGER NOT NULL CHECK(unit_price_minor >= 0),
  line_total_minor INTEGER NOT NULL CHECK(line_total_minor >= 0)
);

CREATE TABLE IF NOT EXISTS quote_messages (
  id TEXT PRIMARY KEY,
  quote_id TEXT NOT NULL REFERENCES quote_requests(id),
  sender_account_id TEXT NOT NULL REFERENCES accounts(id),
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_log (
  id TEXT PRIMARY KEY,
  actor_account_id TEXT REFERENCES accounts(id),
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  action TEXT NOT NULL,
  created_at TEXT NOT NULL
);
