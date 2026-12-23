-- AI Fisheries Sales & Buyer Matching
-- Production PostgreSQL Initial Schema Migration (001_initial_schema.sql)
-- Preserves all 6 roles, USD/SOS dynamic pricing, 10 order statuses,
-- manual EVC Plus admin verification, unique tx_ref constraint, and immutable audit log.

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Enumerations
CREATE TYPE user_role AS ENUM (
  'fisherman',
  'supplier',
  'trader',
  'buyer',
  'restaurant_hotel',
  'admin'
);

CREATE TYPE account_status AS ENUM (
  'active',
  'pending_verification',
  'suspended'
);

CREATE TYPE currency_code AS ENUM ('USD', 'SOS');

CREATE TYPE fish_category AS ENUM (
  'pelagic',
  'reef',
  'shellfish',
  'crustacean',
  'dried'
);

CREATE TYPE delivery_option AS ENUM (
  'pickup',
  'local_delivery',
  'cold_chain'
);

CREATE TYPE quality_grade AS ENUM (
  'export_grade',
  'fresh_daily',
  'standard',
  'frozen'
);

CREATE TYPE listing_status AS ENUM (
  'available',
  'low_stock',
  'sold_out',
  'paused',
  'flagged'
);

CREATE TYPE order_status AS ENUM (
  'pending',
  'accepted',
  'rejected',
  'awaiting_payment',
  'payment_submitted',
  'payment_verified',
  'processing',
  'ready_for_delivery',
  'completed',
  'cancelled'
);

CREATE TYPE payment_status AS ENUM (
  'unpaid',
  'payment_submitted',
  'under_verification',
  'verified',
  'rejected',
  'refunded'
);

CREATE TYPE request_status AS ENUM ('open', 'matched', 'fulfilled', 'closed');

CREATE TYPE report_status AS ENUM ('open', 'reviewed', 'resolved');

-- 2. Users & Accounts
CREATE TABLE users (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name         TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  email             TEXT NOT NULL UNIQUE,
  phone             TEXT NOT NULL UNIQUE,
  password_hash     TEXT NOT NULL, -- scrypt$salt$hash (never store plaintext)
  role              user_role NOT NULL,
  business_name     TEXT NOT NULL,
  location          TEXT NOT NULL,
  bio               TEXT NOT NULL DEFAULT '',
  verified          BOOLEAN NOT NULL DEFAULT FALSE,
  account_status    account_status NOT NULL DEFAULT 'pending_verification',
  is_demo           BOOLEAN NOT NULL DEFAULT FALSE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_users_role_status ON users (role, account_status);
CREATE INDEX idx_users_location ON users (location);

-- 3. Password Reset & Verification Tokens (short-lived, hashed)
CREATE TABLE verification_tokens (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose           TEXT NOT NULL CHECK (purpose IN ('account_verify', 'password_reset')),
  token_hash        TEXT NOT NULL,
  expires_at        TIMESTAMPTZ NOT NULL,
  consumed_at       TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_verification_tokens_user ON verification_tokens (user_id, purpose);

-- 4. Fish Listings
CREATE TABLE listings (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id         UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  title             TEXT NOT NULL,
  species           TEXT NOT NULL,
  category          fish_category NOT NULL,
  description       TEXT NOT NULL DEFAULT '',
  quantity_kg       NUMERIC(12, 2) NOT NULL CHECK (quantity_kg >= 0),
  min_order_qty_kg  NUMERIC(12, 2) NOT NULL CHECK (min_order_qty_kg > 0),
  price_per_kg      NUMERIC(14, 2) NOT NULL CHECK (price_per_kg > 0),
  currency          currency_code NOT NULL DEFAULT 'USD',
  delivery_fee      NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (delivery_fee >= 0),
  location          TEXT NOT NULL,
  quality_grade     quality_grade NOT NULL DEFAULT 'fresh_daily',
  delivery_option   delivery_option NOT NULL DEFAULT 'local_delivery',
  catch_date        DATE NOT NULL,
  status            listing_status NOT NULL DEFAULT 'available',
  image_url         TEXT NOT NULL,
  is_demo           BOOLEAN NOT NULL DEFAULT FALSE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (quantity_kg = 0 OR min_order_qty_kg <= quantity_kg)
);

CREATE INDEX idx_listings_seller ON listings (seller_id);
CREATE INDEX idx_listings_filter ON listings (status, category, location, currency);
CREATE INDEX idx_listings_species ON listings USING gin (to_tsvector('simple', species || ' ' || title));

-- 5. Shopping Cart Items (per user)
CREATE TABLE cart_items (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  listing_id        UUID NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  quantity_kg       NUMERIC(12, 2) NOT NULL CHECK (quantity_kg > 0),
  delivery_option   delivery_option NOT NULL DEFAULT 'local_delivery',
  added_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, listing_id)
);

-- 6. Purchase Requests
CREATE TABLE purchase_requests (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_id            UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  species             TEXT NOT NULL,
  category            fish_category NOT NULL,
  quantity_kg         NUMERIC(12, 2) NOT NULL CHECK (quantity_kg > 0),
  min_price           NUMERIC(14, 2) NOT NULL CHECK (min_price >= 0),
  max_price           NUMERIC(14, 2) NOT NULL CHECK (max_price > 0),
  currency            currency_code NOT NULL DEFAULT 'USD',
  preferred_location  TEXT NOT NULL,
  delivery_option     delivery_option NOT NULL DEFAULT 'local_delivery',
  notes               TEXT NOT NULL DEFAULT '',
  status              request_status NOT NULL DEFAULT 'open',
  linked_listing_id   UUID REFERENCES listings(id) ON DELETE SET NULL,
  is_demo             BOOLEAN NOT NULL DEFAULT FALSE,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (min_price <= max_price)
);

CREATE INDEX idx_requests_buyer ON purchase_requests (buyer_id);
CREATE INDEX idx_requests_status ON purchase_requests (status, preferred_location);

-- 7. Orders
CREATE TABLE orders (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_ref               TEXT NOT NULL UNIQUE,
  listing_id              UUID NOT NULL REFERENCES listings(id) ON DELETE RESTRICT,
  request_id              UUID REFERENCES purchase_requests(id) ON DELETE SET NULL,
  buyer_id                UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  seller_id               UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  species_snapshot        TEXT NOT NULL,
  listing_title_snapshot  TEXT NOT NULL,
  image_snapshot          TEXT NOT NULL,
  location_snapshot       TEXT NOT NULL,
  quantity_kg             NUMERIC(12, 2) NOT NULL CHECK (quantity_kg > 0),
  unit_price              NUMERIC(14, 2) NOT NULL CHECK (unit_price > 0),
  currency                currency_code NOT NULL,
  subtotal                NUMERIC(14, 2) NOT NULL CHECK (subtotal >= 0),
  delivery_fee            NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (delivery_fee >= 0),
  total_payable           NUMERIC(14, 2) NOT NULL CHECK (total_payable = subtotal + delivery_fee),
  delivery_option         delivery_option NOT NULL,
  delivery_note           TEXT NOT NULL DEFAULT '',
  stock_deducted          BOOLEAN NOT NULL DEFAULT FALSE,
  status                  order_status NOT NULL DEFAULT 'awaiting_payment',
  payment_status          payment_status NOT NULL DEFAULT 'unpaid',
  latest_payment_id       UUID,
  is_demo                 BOOLEAN NOT NULL DEFAULT FALSE,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (buyer_id <> seller_id),
  -- Defense-in-depth payment gate at database level:
  CHECK (
    status NOT IN ('processing', 'ready_for_delivery', 'completed')
    OR payment_status = 'verified'
  )
);

CREATE INDEX idx_orders_buyer ON orders (buyer_id, created_at DESC);
CREATE INDEX idx_orders_seller ON orders (seller_id, created_at DESC);
CREATE INDEX idx_orders_status ON orders (status, payment_status);

-- 8. Order Status History (append-only)
CREATE TABLE order_history (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id    UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status      order_status NOT NULL,
  note        TEXT NOT NULL,
  actor_id    UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_name  TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_order_history_order ON order_history (order_id, created_at ASC);

-- 9. EVC Plus Payments (manual admin verification — zero PIN/OTP columns!)
CREATE TABLE payments (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id                UUID NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  order_ref               TEXT NOT NULL,
  buyer_id                UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  evc_sender_phone        TEXT NOT NULL,
  tx_ref                  TEXT NOT NULL,
  amount_sent             NUMERIC(14, 2) NOT NULL CHECK (amount_sent > 0),
  expected_amount         NUMERIC(14, 2) NOT NULL CHECK (expected_amount > 0),
  currency                currency_code NOT NULL,
  paid_at                 TIMESTAMPTZ NOT NULL,
  receipt_image_url       TEXT,
  status                  payment_status NOT NULL DEFAULT 'payment_submitted',
  admin_note              TEXT NOT NULL DEFAULT '',
  verified_by_admin_id    UUID REFERENCES users(id) ON DELETE SET NULL,
  verified_by_admin_name  TEXT,
  verified_at             TIMESTAMPTZ,
  is_demo                 BOOLEAN NOT NULL DEFAULT FALSE,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Globally unique case-insensitive Transaction ID index (blocks duplicate reuse)
CREATE UNIQUE INDEX uq_payments_tx_ref_upper ON payments (upper(trim(tx_ref)));
CREATE INDEX idx_payments_order ON payments (order_id);
CREATE INDEX idx_payments_status ON payments (status, created_at DESC);

ALTER TABLE orders
  ADD CONSTRAINT fk_orders_latest_payment
  FOREIGN KEY (latest_payment_id) REFERENCES payments(id) ON DELETE SET NULL;

-- 10. Immutable Payment Verification Audit Log
CREATE TABLE payment_audit_logs (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id        UUID NOT NULL REFERENCES payments(id) ON DELETE RESTRICT,
  order_id          UUID NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  order_ref         TEXT NOT NULL,
  tx_ref            TEXT NOT NULL,
  admin_id          UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  admin_name        TEXT NOT NULL,
  prev_status       payment_status NOT NULL,
  next_status       payment_status NOT NULL,
  amount_sent       NUMERIC(14, 2) NOT NULL,
  expected_amount   NUMERIC(14, 2) NOT NULL,
  currency          currency_code NOT NULL,
  note              TEXT NOT NULL CHECK (char_length(trim(note)) > 0),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_payment ON payment_audit_logs (payment_id, created_at DESC);
CREATE INDEX idx_audit_order ON payment_audit_logs (order_id, created_at DESC);

CREATE OR REPLACE FUNCTION prevent_audit_log_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'payment_audit_logs is append-only and cannot be modified or deleted';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_payment_audit_logs_immutable
BEFORE UPDATE OR DELETE ON payment_audit_logs
FOR EACH ROW EXECUTE FUNCTION prevent_audit_log_mutation();

-- 11. Business EVC Plus Payment Settings (singleton row)
CREATE TABLE business_payment_settings (
  id                    SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  business_name         TEXT NOT NULL,
  evc_receiving_number  TEXT NOT NULL,
  instructions_en       TEXT NOT NULL,
  instructions_so       TEXT NOT NULL,
  supported_currencies  currency_code[] NOT NULL DEFAULT ARRAY['USD', 'SOS']::currency_code[],
  sos_per_usd_rate      NUMERIC(12, 2) NOT NULL CHECK (sos_per_usd_rate > 0),
  verification_method   TEXT NOT NULL DEFAULT 'manual_admin' CHECK (verification_method = 'manual_admin'),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by            TEXT NOT NULL
);

-- 12. Messaging, Notifications & Reports
CREATE TABLE conversations (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_ids UUID[] NOT NULL CHECK (array_length(participant_ids, 1) >= 2),
  listing_id      UUID REFERENCES listings(id) ON DELETE SET NULL,
  order_id        UUID REFERENCES orders(id) ON DELETE SET NULL,
  subject         TEXT NOT NULL,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_conversations_participants ON conversations USING gin (participant_ids);

CREATE TABLE messages (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id       UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  body            TEXT NOT NULL CHECK (char_length(trim(body)) > 0),
  read_by         UUID[] NOT NULL DEFAULT ARRAY[]::UUID[],
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_messages_conversation ON messages (conversation_id, created_at ASC);

CREATE TABLE notifications (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type          TEXT NOT NULL,
  title_en      TEXT NOT NULL,
  title_so      TEXT NOT NULL,
  body_en       TEXT NOT NULL,
  body_so       TEXT NOT NULL,
  target_screen TEXT,
  target_id     TEXT,
  is_read       BOOLEAN NOT NULL DEFAULT FALSE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_notifications_user ON notifications (user_id, is_read, created_at DESC);

CREATE TABLE reports (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  target_type TEXT NOT NULL CHECK (target_type IN ('user', 'listing')),
  target_id   UUID NOT NULL,
  reason      TEXT NOT NULL,
  status      report_status NOT NULL DEFAULT 'open',
  admin_note  TEXT NOT NULL DEFAULT '',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMIT;
