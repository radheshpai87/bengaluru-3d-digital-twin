import "server-only";
import { mkdirSync } from "node:fs";
import path from "node:path";

/**
 * One SQL interface, two engines:
 *   - DATABASE_URL set: a real PostgreSQL server (Docker, production).
 *   - otherwise: PGlite, the same PostgreSQL running inside this process, saved in ./.data.
 * Map data is not stored here. It is read-only and served as static tiles.
 */
interface Db {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text UNIQUE,
  name text NOT NULL,
  password_hash text,
  created_at timestamptz NOT NULL DEFAULT now()
);
-- People who sign in with Google and others have no password, and not every service gives a verified email.
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;
ALTER TABLE users ALTER COLUMN email DROP NOT NULL;
CREATE TABLE IF NOT EXISTS identities (
  provider text NOT NULL,
  subject text NOT NULL,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (provider, subject)
);
CREATE INDEX IF NOT EXISTS identities_user ON identities(user_id);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
CREATE TABLE IF NOT EXISTS projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  state jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS projects_user ON projects(user_id, updated_at DESC);
CREATE TABLE IF NOT EXISTS chats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title text NOT NULL,
  lines jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS chats_project ON chats(project_id, updated_at DESC);
CREATE TABLE IF NOT EXISTS api_cache (
  key text PRIMARY KEY,
  body jsonb NOT NULL,
  expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS rate_limits (
  key text PRIMARY KEY,
  hits integer NOT NULL,
  resets_at timestamptz NOT NULL
);
-- The admin panel. The role is only ever set from the server, by scripts/admin.sh.
ALTER TABLE users ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'member';
ALTER TABLE users ADD COLUMN IF NOT EXISTS paused_at timestamptz;
ALTER TABLE users ADD COLUMN IF NOT EXISTS seen_on date;
-- Set while a password was chosen by someone else: it must be replaced at the first sign-in, and stops working at this time.
ALTER TABLE users ADD COLUMN IF NOT EXISTS temp_until timestamptz;
-- The owner's account. The database itself refuses to delete, pause or demote it, whoever asks.
ALTER TABLE users ADD COLUMN IF NOT EXISTS owner boolean NOT NULL DEFAULT false;
CREATE OR REPLACE FUNCTION keep_owner() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'the owner account cannot be deleted'; END IF;
  IF NOT NEW.owner OR NEW.role <> 'admin' OR NEW.paused_at IS NOT NULL THEN RAISE EXCEPTION 'the owner account cannot be paused or demoted'; END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS keep_owner ON users;
DROP TRIGGER IF EXISTS keep_owner_row ON users;
CREATE TRIGGER keep_owner BEFORE UPDATE ON users FOR EACH ROW WHEN (OLD.owner) EXECUTE FUNCTION keep_owner();
CREATE TRIGGER keep_owner_row BEFORE DELETE ON users FOR EACH ROW WHEN (OLD.owner) EXECUTE FUNCTION keep_owner();
-- How many requests each account made in a day, by kind. Not what was asked for.
CREATE TABLE IF NOT EXISTS user_calls (
  day date NOT NULL,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind text NOT NULL,
  n integer NOT NULL,
  PRIMARY KEY (user_id, day, kind)
);
CREATE TABLE IF NOT EXISTS password_resets (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL
);
CREATE TABLE IF NOT EXISTS admin_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at timestamptz NOT NULL DEFAULT now(),
  admin_id uuid REFERENCES users(id) ON DELETE SET NULL,
  action text NOT NULL,
  target uuid,
  detail text
);
-- Usage is kept as totals for the day. No row here belongs to a person.
CREATE TABLE IF NOT EXISTS usage_daily (
  day date NOT NULL,
  event text NOT NULL,
  detail text NOT NULL DEFAULT '',
  n bigint NOT NULL,
  PRIMARY KEY (day, event, detail)
);
-- Tells two visitors apart for one day. Both tables are emptied once the day is over, so the codes lead nowhere.
CREATE TABLE IF NOT EXISTS visit_salt (
  day date PRIMARY KEY,
  salt text NOT NULL
);
CREATE TABLE IF NOT EXISTS visit_seen (
  day date NOT NULL,
  who text NOT NULL,
  PRIMARY KEY (day, who)
);
CREATE TABLE IF NOT EXISTS faults (
  id text PRIMARY KEY,
  source text NOT NULL,
  place text NOT NULL,
  message text NOT NULL,
  stack text NOT NULL DEFAULT '',
  browser text NOT NULL DEFAULT '',
  n integer NOT NULL DEFAULT 1,
  first_at timestamptz NOT NULL DEFAULT now(),
  last_at timestamptz NOT NULL DEFAULT now(),
  fixed_at timestamptz
);`;
/** Days run from midnight to midnight in India. */
export const TODAY = "(now() AT TIME ZONE 'Asia/Kolkata')::date";

async function connect(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { Pool } = await import("pg");
    const pool = new Pool({ connectionString: url, max: 10, connectionTimeoutMillis: 5000 });
    pool.on("error", (e) => console.error("postgres pool error:", e.message));
    await pool.query(SCHEMA);
    return { query: async (sql, params) => (await pool.query(sql, params)).rows as never };
  }
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_EMBEDDED_DB !== "1")
    throw new Error("DATABASE_URL is required in production");
  const { PGlite } = await import("@electric-sql/pglite");
  const dir = process.env.PGLITE_DIR ?? path.join(process.cwd(), ".data", "pg");
  if (dir !== "memory://") mkdirSync(path.dirname(dir), { recursive: true });
  const lite = new PGlite(dir);
  await lite.exec(SCHEMA);
  return { query: async (sql, params) => (await lite.query(sql, params as never[])).rows as never };
}

// Survives hot reloads in development; a failed connection is retried on the next call.
const g = globalThis as { __nakshaDb?: Promise<Db> };
/** Forget what has expired every ten minutes, so sign-in counts, old sessions and cached replies do not pile up. */
const tidy = globalThis as { __nakshaTidy?: ReturnType<typeof setInterval> };
function keepTidy() { if (tidy.__nakshaTidy) return; tidy.__nakshaTidy = setInterval(() => { for (const q of ["DELETE FROM rate_limits WHERE resets_at < now()", "DELETE FROM sessions WHERE expires_at < now()", "DELETE FROM api_cache WHERE expires_at < now()", "DELETE FROM password_resets WHERE expires_at < now()", `DELETE FROM visit_seen WHERE day < ${TODAY}`, `DELETE FROM visit_salt WHERE day < ${TODAY}`, `DELETE FROM usage_daily WHERE day < ${TODAY} - 400`, `DELETE FROM user_calls WHERE day < ${TODAY} - 90`, "DELETE FROM faults WHERE last_at < now() - interval '90 days'", "DELETE FROM admin_log WHERE at < now() - interval '400 days'"]) sql(q).catch((e) => console.error("tidy:", e.message)); }, 600_000); tidy.__nakshaTidy.unref?.(); }
export async function sql<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<T[]> {
  g.__nakshaDb ??= connect().catch((e) => { g.__nakshaDb = undefined; throw e; });
  const db = await g.__nakshaDb; keepTidy(); return db.query<T>(text, params);
}
