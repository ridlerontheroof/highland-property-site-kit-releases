CREATE TABLE IF NOT EXISTS site_flags (
  key text PRIMARY KEY,
  set_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS lead_appfolio (
  lead_id integer PRIMARY KEY,
  accepted_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS renter_guest_cards (
  card_key text PRIMARY KEY,
  guest_card_id text,
  claimed_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS booking_holds (
  slot_key text PRIMARY KEY,
  request_key text NOT NULL,
  expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS booking_attempts (
  request_key text PRIMARY KEY,
  status text NOT NULL,
  response text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS lead_details (
  lead_id integer PRIMARY KEY,
  unit text,
  source text
);
