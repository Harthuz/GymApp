-- Esquema do banco do GymApp (PostgreSQL 14+).
-- Pode ser executado de novo em um banco existente: não apaga nem altera dados.
-- Execute como dono da tabela ou administrador, não como gymapp_writer.
BEGIN;

-- Única tabela. O celular envia uma cópia completa e a linha 1 é substituída.
CREATE TABLE IF NOT EXISTS gymapp_snapshot (
  id integer PRIMARY KEY CHECK (id = 1),
  payload jsonb NOT NULL,
  synced_at timestamptz NOT NULL DEFAULT now()
);
COMMENT ON COLUMN gymapp_snapshot.payload IS
  '{ version, exercises[], workouts[], sessions[], active, runs[] }';

-- As visões abaixo leem o JSON como tabelas. Cópias enviadas por versões
-- anteriores ao catálogo não têm "exercises" nem "exerciseId".

-- Catálogo: um exercício por linha.
CREATE OR REPLACE VIEW gymapp_exercises AS
SELECT x->>'id' AS exercise_id,
       x->>'name' AS name,
       ARRAY(SELECT jsonb_array_elements_text(COALESCE(x->'aliases', '[]'))) AS aliases
FROM gymapp_snapshot
CROSS JOIN LATERAL jsonb_array_elements(COALESCE(payload->'exercises', '[]')) AS x;

-- Exercícios planejados em cada treino-modelo.
CREATE OR REPLACE VIEW gymapp_workout_exercises AS
SELECT w->>'id' AS workout_id,
       w->>'name' AS workout,
       e.pos::int AS position,
       e.item->>'exerciseId' AS exercise_id,
       e.item->>'name' AS exercise,
       (e.item->>'sets')::int AS sets,
       e.item->>'reps' AS reps,
       (e.item->>'rest')::int AS rest_seconds,
       (e.item->>'weight')::numeric AS weight,
       COALESCE(e.item->>'unit', 'kg') AS unit,
       e.item->>'notes' AS notes
FROM gymapp_snapshot
CROSS JOIN LATERAL jsonb_array_elements(payload->'workouts') AS w
CROSS JOIN LATERAL jsonb_array_elements(w->'exercises') WITH ORDINALITY AS e(item, pos);

-- Treinos feitos.
CREATE OR REPLACE VIEW gymapp_sessions AS
SELECT s->>'id' AS session_id,
       s->>'workoutId' AS workout_id,
       s->>'workoutName' AS workout,
       to_timestamp((s->>'startedAt')::bigint / 1000.0) AS started_at,
       to_timestamp((s->>'finishedAt')::bigint / 1000.0) AS finished_at
FROM gymapp_snapshot
CROSS JOIN LATERAL jsonb_array_elements(payload->'sessions') AS s;

-- Séries concluídas, uma por linha.
CREATE OR REPLACE VIEW gymapp_sets AS
SELECT s->>'id' AS session_id,
       s->>'workoutName' AS workout,
       to_timestamp((s->>'startedAt')::bigint / 1000.0) AS started_at,
       e.pos::int AS exercise_position,
       e.item->>'exerciseId' AS exercise_id,
       e.item->>'name' AS exercise,
       COALESCE((r.item->>'index')::int + 1, r.pos::int) AS set_number,
       (r.item->>'reps')::int AS reps,
       (r.item->>'weight')::numeric AS weight,
       COALESCE(r.item->>'unit', 'kg') AS unit,
       NULLIF(r.item->>'note', '') AS note
FROM gymapp_snapshot
CROSS JOIN LATERAL jsonb_array_elements(payload->'sessions') AS s
CROSS JOIN LATERAL jsonb_array_elements(s->'exercises') WITH ORDINALITY AS e(item, pos)
CROSS JOIN LATERAL jsonb_array_elements(e.item->'sets') WITH ORDINALITY AS r(item, pos);

-- Corridas e caminhadas, uma por linha. route = trechos de [latitude, longitude].
CREATE OR REPLACE VIEW gymapp_runs AS
SELECT r->>'id' AS run_id,
       r->>'type' AS type,
       to_timestamp((r->>'startedAt')::bigint / 1000.0) AS started_at,
       to_timestamp((r->>'finishedAt')::bigint / 1000.0) AS finished_at,
       (r->>'distance')::numeric AS distance_m,
       (r->>'secs')::numeric AS moving_seconds,
       (r->>'secs')::numeric / NULLIF((r->>'distance')::numeric / 1000, 0) AS pace_seconds_per_km,
       r->'splits' AS splits,
       r->'route' AS route,
       (r->>'approx')::numeric AS estimated_m,
       COALESCE((r->>'indoor')::boolean, false) AS treadmill
FROM gymapp_snapshot
CROSS JOIN LATERAL jsonb_array_elements(COALESCE(payload->'runs', '[]')) AS r;

COMMIT;
