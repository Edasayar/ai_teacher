// Veritabanı: DATABASE_URL varsa Postgres (Neon, Supabase, kendi sunucun),
// yoksa geliştirme için kurulum gerektirmeyen yerel PGlite (./.data klasörü).
import type { Pool } from "pg";

type Row = Record<string, any>;
type Query = (sql: string, params?: unknown[]) => Promise<{ rows: Row[] }>;
type Db = { query: Query; tx: <T>(fn: (query: Query) => Promise<T>) => Promise<T> };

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
-- Konu anlatımı kataloğu: ders > sınıf > ünite > konu. plans: üniteyi açan paketler.
CREATE TABLE IF NOT EXISTS units (
  id         SERIAL PRIMARY KEY,
  subject    TEXT NOT NULL DEFAULT 'Matematik',
  grade      INTEGER NOT NULL DEFAULT 8,
  title      TEXT NOT NULL,
  sort       INTEGER NOT NULL DEFAULT 0,
  active     BOOLEAN NOT NULL DEFAULT TRUE,
  plans      JSONB NOT NULL DEFAULT '["pro"]',
  updated_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS topics (
  id      SERIAL PRIMARY KEY,
  unit_id INTEGER NOT NULL REFERENCES units(id) ON DELETE CASCADE,
  title   TEXT NOT NULL,
  sort    INTEGER NOT NULL DEFAULT 0,
  active  BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE INDEX IF NOT EXISTS topics_unit ON topics(unit_id, sort);
CREATE TABLE IF NOT EXISTS app_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
-- Katalog v2: sınav (LGS, TYT, AYT…) alanı; sınıf isteğe bağlı.
ALTER TABLE units ADD COLUMN IF NOT EXISTS exam TEXT NOT NULL DEFAULT 'LGS';
ALTER TABLE units ALTER COLUMN grade DROP NOT NULL;
-- Hazır dersler: yönetici bir kez hazırlar (taslak), onaylayınca yayınlar; öğrenciye yapay zekâ maliyeti olmadan oynatılır.
-- Haftalık soru hakkı ve ders programı ayarları (paket başına)
ALTER TABLE plans ADD COLUMN IF NOT EXISTS weekly_questions INTEGER;
ALTER TABLE plans ADD COLUMN IF NOT EXISTS schedule_only BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE plans ADD COLUMN IF NOT EXISTS streak_bonus INT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS grade TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS goal TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS weekly_goal INTEGER;
ALTER TABLE users ADD COLUMN IF NOT EXISTS parent_email TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS parent_token TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS parent_weekly BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS notify JSONB NOT NULL DEFAULT '{}';
CREATE UNIQUE INDEX IF NOT EXISTS users_parent_token ON users(parent_token);
-- Soru geçmişi: yapay zekânın cevabı olduğu gibi saklanır, tahtada yeniden oynatılır (yapay zekâ çağrısı ve hak harcamadan).
CREATE TABLE IF NOT EXISTS history (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind       TEXT NOT NULL,              -- solve | practice | topic
  subject    TEXT,
  topic      TEXT,
  unit       TEXT,
  question   TEXT NOT NULL DEFAULT '',
  answer     TEXT,
  content    TEXT NOT NULL,
  image      TEXT,                       -- base64 (fotoğraflı soru)
  image_type TEXT,
  ok         BOOLEAN NOT NULL DEFAULT TRUE,
  quiz_right INTEGER NOT NULL DEFAULT 0,
  quiz_wrong INTEGER NOT NULL DEFAULT 0,
  asks       INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS history_user ON history(user_id, created_at DESC);
-- Yoklama sorularının ilk denemedeki sonucu (zayıf konu analizi için)
CREATE TABLE IF NOT EXISTS quiz_log (
  id         BIGSERIAL PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  history_id TEXT,
  subject    TEXT,
  topic      TEXT,
  kind       TEXT,
  first_try  BOOLEAN NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS quiz_log_user ON quiz_log(user_id, created_at DESC);
CREATE TABLE IF NOT EXISTS push_subs (
  endpoint   TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  keys       JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS user_badges (
  user_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code      TEXT NOT NULL,
  earned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, code)
);
-- Sonuna kadar izlenen çözümler ve konu anlatımları (günlük dersin tamamlanması bunlara göre sayılır)
CREATE TABLE IF NOT EXISTS study_log (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day     DATE NOT NULL,
  ref     TEXT NOT NULL,
  kind    TEXT NOT NULL,
  points  INTEGER NOT NULL,
  at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, day, ref)
);
-- Gönderilen hatırlatma ve e-postalar (aynı şey iki kez gitmesin)
CREATE TABLE IF NOT EXISTS sent_log (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind    TEXT NOT NULL,
  ref     TEXT NOT NULL,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, kind, ref)
);
-- Hesap silinince ödeme kayıtları yasal saklama süresi için kalır (kullanıcı bağı kopar, alıcı bilgisi kayıtta tutulur).
ALTER TABLE payments ADD COLUMN IF NOT EXISTS buyer_name TEXT;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS buyer_email TEXT;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.referential_constraints WHERE constraint_name = 'payments_user_id_fkey' AND delete_rule = 'CASCADE') THEN
    ALTER TABLE payments DROP CONSTRAINT payments_user_id_fkey;
    ALTER TABLE payments ALTER COLUMN user_id DROP NOT NULL;
    ALTER TABLE payments ADD CONSTRAINT payments_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL;
  END IF;
END $$;
ALTER TABLE plans ADD COLUMN IF NOT EXISTS schedule_days INTEGER NOT NULL DEFAULT 5;
-- E-posta bülteni: anasayfadan abone olanlar (çift onaylı: onay bağlantısına tıklayınca aktif olur)
CREATE TABLE IF NOT EXISTS subscribers (
  email        TEXT PRIMARY KEY,
  token        TEXT NOT NULL UNIQUE,
  status       TEXT NOT NULL DEFAULT 'pending',
  source       TEXT NOT NULL DEFAULT 'anasayfa',
  ip           TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  mailed_at    TIMESTAMPTZ,
  confirmed_at TIMESTAMPTZ,
  unsub_at     TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS campaigns (
  id         TEXT PRIMARY KEY,
  subject    TEXT NOT NULL,
  body       TEXT NOT NULL,
  link_url   TEXT,
  link_text  TEXT,
  status     TEXT NOT NULL DEFAULT 'sending',
  total      INTEGER NOT NULL DEFAULT 0,
  sent       INTEGER NOT NULL DEFAULT 0,
  failed     INTEGER NOT NULL DEFAULT 0,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  done_at    TIMESTAMPTZ
);
-- Öğrencinin ders programı: slots = [{"d":1,"t":"19:00"}] (d: 1 Pazartesi … 7 Pazar)
CREATE TABLE IF NOT EXISTS schedules (
  user_id      TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  slots        JSONB NOT NULL DEFAULT '[]',
  locked       BOOLEAN NOT NULL DEFAULT FALSE,
  changed_week DATE,                      -- öğrencinin son değiştirdiği haftanın pazartesi günü
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS usage_day ON usage(day);
CREATE TABLE IF NOT EXISTS lessons (
  topic_id     INTEGER PRIMARY KEY REFERENCES topics(id) ON DELETE CASCADE,
  notes        TEXT NOT NULL DEFAULT '',
  draft        JSONB,
  published    JSONB,
  updated_at   TIMESTAMPTZ,
  published_at TIMESTAMPTZ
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
    const query: Query = (sql, params) => pool.query(sql, params as any[]);
    return {
      query,
      tx: async (fn) => {
        const c = await pool.connect();
        try {
          await c.query("BEGIN");
          const r = await fn((sql, params) => c.query(sql, params as any[]));
          await c.query("COMMIT");
          return r;
        } catch (e) { await c.query("ROLLBACK").catch(() => {}); throw e; }
        finally { c.release(); }
      },
    };
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const dir = process.env.PGLITE_DIR || "./.data/pglite";
  // PGlite üst klasörü kendisi oluşturamıyor; ilk çalıştırmada .data klasörünü biz açıyoruz.
  if (dir !== ":memory:") (await import("node:fs")).mkdirSync(dir, { recursive: true });
  const pg = new PGlite(dir === ":memory:" ? undefined : dir);
  await pg.exec(SCHEMA);
  return {
    query: (sql, params) => pg.query(sql, params as any[]) as Promise<{ rows: Row[] }>,
    tx: (fn) => pg.transaction((t) => fn((sql, params) => t.query(sql, params as any[]) as Promise<{ rows: Row[] }>)),
  };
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

/** Hepsi ya da hiçbiri: fn içindeki sorgular tek işlemde çalışır. */
export async function tx<T>(fn: (query: Query) => Promise<T>) {
  return (await db()).tx(fn);
}
