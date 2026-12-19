CREATE TABLE IF NOT EXISTS gymapp_snapshot (
  id integer PRIMARY KEY CHECK (id = 1),
  payload jsonb NOT NULL,
  synced_at timestamptz NOT NULL DEFAULT now()
);
