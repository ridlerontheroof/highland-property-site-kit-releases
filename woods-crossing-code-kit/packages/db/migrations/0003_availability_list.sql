CREATE TABLE IF NOT EXISTS availability_list (
  key text PRIMARY KEY,
  payload text,
  fetched_at timestamptz,
  attempted_at timestamptz,
  lease_until timestamptz,
  lease_owner text,
  failures integer NOT NULL DEFAULT 0,
  alerted_at timestamptz
);
