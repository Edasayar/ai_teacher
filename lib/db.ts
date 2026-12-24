// Veritabanı: DATABASE_URL varsa Postgres (Neon, Supabase, kendi sunucun),
// yoksa geliştirme için kurulum gerektirmeyen yerel PGlite (./.data klasörü).
import type { Pool } from "pg";

type Row = Record<string, any>;
type Db = { query: (sql: string, params?: unknown[]) => Promise<{ rows: Row[] }> };

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  parent_consent BOOLEAN NOT NULL DEFAULT FALSE,
  trial_used    INTEGER NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS subscriptions (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan       TEXT NOT NULL,
  starts_at  TIMESTAMPTZ NOT NULL,
  ends_at    TIMESTAMPTZ NOT NULL,
  payment_id TEXT
);
CREATE INDEX IF NOT EXISTS subscriptions_user ON subscriptions(user_id, ends_at);
CREATE TABLE IF NOT EXISTS payments (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan        TEXT NOT NULL,
  amount      NUMERIC(10,2) NOT NULL,
  provider    TEXT NOT NULL,
  token       TEXT,
  status      TEXT NOT NULL,             -- pending | paid | failed
  provider_payment_id TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  paid_at     TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS payments_token ON payments(token);
CREATE TABLE IF NOT EXISTS usage (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day     DATE NOT NULL,
  kind    TEXT NOT NULL,                 -- question | ask
  count   INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day, kind)
);
ALTER TABLE users ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'student';   -- student | admin
CREATE TABLE IF NOT EXISTS plans (
  id              TEXT PRIMARY KEY,          -- standard | pro
  name            TEXT NOT NULL,
  price           NUMERIC(10,2) NOT NULL,
  days            INTEGER NOT NULL,
  daily_questions INTEGER NOT NULL,
  badge           TEXT NOT NULL DEFAULT '',
  caps            JSONB NOT NULL DEFAULT '{}',
  features        JSONB NOT NULL DEFAULT '[]',
  active          BOOLEAN NOT NULL DEFAULT TRUE,
  sort            INTEGER NOT NULL DEFAULT 0,
  updated_at      TIMESTAMPTZ
);
`;

let dbPromise: Promise<Db> | null = null;

async function open(): Promise<Db> {
  if (process.env.DATABASE_URL) {
    const { Pool } = await import("pg");
    const pool: Pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL) ? undefined : { rejectUnauthorized: false },
    });
    await pool.query(SCHEMA);
    return { query: (sql, params) => pool.query(sql, params as any[]) };
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const dir = process.env.PGLITE_DIR || "./.data/pglite";
  // PGlite üst klasörü kendisi oluşturamıyor; ilk çalıştırmada .data klasörünü biz açıyoruz.
  if (dir !== ":memory:") (await import("node:fs")).mkdirSync(dir, { recursive: true });
  const pg = new PGlite(dir === ":memory:" ? undefined : dir);
  await pg.exec(SCHEMA);
  return { query: (sql, params) => pg.query(sql, params as any[]) as Promise<{ rows: Row[] }> };
}

export function db(): Promise<Db> {
  const g = globalThis as unknown as { __aiDb?: Promise<Db> };
  // Açılış başarısız olursa bir sonraki istekte yeniden denensin (hata kalıcı olarak önbelleğe alınmasın).
  if (!g.__aiDb) g.__aiDb = open().catch((e) => { g.__aiDb = undefined; console.error("Veritabanı açılamadı:", e); throw e; });
  dbPromise = g.__aiDb;
  return dbPromise;
}

export async function q(sql: string, params: unknown[] = []) {
  return (await db()).query(sql, params);
}
