// Konu anlatımı kataloğu: Sınav (LGS, TYT, AYT…) → Ders → Ünite → Konu.
// Üniteler ve konular veritabanında durur, /yonetim/uniteler'den düzenlenir.
// Bir ünitenin açık olması için iki şart var:
//   1) öğrencinin paketinde "Konu anlatımı" yetkisi açık olmalı,
//   2) ünite o pakete açılmış olmalı (units.plans).
import { q, tx } from "./db";
import { PLAN_IDS } from "./plans";
import { CATALOG_SEED } from "./catalog-seed";
import type { Access } from "./access";

export type LessonStatus = "none" | "draft" | "published" | "both"; // both: yayında + yeni taslak var
export type Topic = { id: number; title: string; active: boolean; lesson: LessonStatus };
export type Unit = { id: number; exam: string; subject: string; grade: number | null; title: string; active: boolean; plans: string[]; topics: Topic[] };

/** Öğrenciye gösterilen hâli: kilitliyse hangi paketlerin açtığı yazar; ready = hazır (kayıtlı) ders var. */
export type StudentUnit = {
  id: number; exam: string; subject: string; grade: number | null; title: string; locked: boolean; openIn: string[];
  topics: { id: number; title: string; ready: boolean }[];
};

const PLANS_DEFAULT = JSON.stringify(["pro"]);

async function insertGroups(query: (sql: string, p?: unknown[]) => Promise<{ rows: any[] }>, groups: typeof CATALOG_SEED, startSort: number) {
  let sort = startSort;
  for (const g of groups) {
    for (const [title, topics] of g.units) {
      const { rows: [u] } = await query(
        "INSERT INTO units (exam, subject, grade, title, sort, plans) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id",
        [g.exam, g.subject, g.grade, title, sort++, PLANS_DEFAULT]);
      for (const [j, t] of topics.entries()) await query("INSERT INTO topics (unit_id, title, sort) VALUES ($1, $2, $3)", [u.id, t, j]);
    }
  }
}

// İlk açılışta başlangıç kataloğunu yükler. Önceki sürümden (yalnızca LGS matematik) gelen kurulumlara
// eksik sınav/ders gruplarını bir kez ekler. Yönetici sonradan silse de geri gelmez.
function seed() {
  const g = globalThis as unknown as { __unitSeed?: Promise<void> };
  if (!g.__unitSeed) {
    g.__unitSeed = tx(async (query) => {
      const { rows: meta } = await query("SELECT key FROM app_meta WHERE key IN ('units_seeded', 'catalog_v2')");
      const has = new Set(meta.map((m: any) => m.key));
      // v3: LGS Din Kültürü ve İngilizce konu anlatımından çıkarıldı (bir kez; yönetici sonradan eklerse dokunulmaz).
      const { rows: v3 } = await query("SELECT 1 FROM app_meta WHERE key = 'catalog_v3'");
      if (!v3.length) {
        await query("DELETE FROM units WHERE exam = 'LGS' AND subject IN ('Din Kültürü ve Ahlak Bilgisi', 'İngilizce')");
        await query("INSERT INTO app_meta (key, value) VALUES ('catalog_v3', '1') ON CONFLICT DO NOTHING");
      }
      if (has.has("catalog_v2")) return;
      await query("INSERT INTO app_meta (key, value) VALUES ('units_seeded', '1'), ('catalog_v2', '1') ON CONFLICT DO NOTHING");
      const { rows: existing } = await query("SELECT exam, subject, MAX(sort) AS s FROM units GROUP BY exam, subject");
      if (!has.has("units_seeded") && existing.length === 0) { await insertGroups(query, CATALOG_SEED, 0); return; }
      // Eski kurulum: var olan sınav/ders gruplarına dokunma, eksikleri sona ekle.
      const present = new Set(existing.map((r: any) => `${r.exam}|${r.subject}`));
      const maxSort = existing.reduce((m: number, r: any) => Math.max(m, Number(r.s) || 0), 0);
      await insertGroups(query, CATALOG_SEED.filter((x) => !present.has(`${x.exam}|${x.subject}`)), maxSort + 1);
    }).catch((e) => { g.__unitSeed = undefined; throw e; });
  }
  return g.__unitSeed;
}

const json = (v: unknown) => (typeof v === "string" ? JSON.parse(v) : v);
const status = (r: any): LessonStatus => (r.has_pub ? (r.has_draft ? "both" : "published") : r.has_draft ? "draft" : "none");

export async function getUnits(): Promise<Unit[]> {
  await seed();
  const { rows: us } = await q("SELECT * FROM units ORDER BY sort, id");
  const { rows: ts } = await q(
    `SELECT t.*, (l.published IS NOT NULL) AS has_pub, (l.draft IS NOT NULL) AS has_draft
     FROM topics t LEFT JOIN lessons l ON l.topic_id = t.id ORDER BY t.sort, t.id`);
  return us.map((u) => ({
    id: u.id, exam: u.exam || "LGS", subject: u.subject, grade: u.grade == null ? null : Number(u.grade), title: u.title, active: !!u.active,
    plans: ((json(u.plans) as string[]) || []).filter((p) => PLAN_IDS.includes(p as never)),
    topics: ts.filter((t) => t.unit_id === u.id).map((t) => ({ id: t.id, title: t.title, active: !!t.active, lesson: status(t) })),
  }));
}

/** Öğrencinin göreceği liste: yalnızca yayındaki üniteler ve konular, kilit durumuyla. */
export async function unitsFor(a: Access, planHasTopics: Record<string, boolean>): Promise<StudentUnit[]> {
  return (await getUnits())
    .filter((u) => u.active)
    .map((u) => ({
      id: u.id, exam: u.exam, subject: u.subject, grade: u.grade, title: u.title,
      locked: !a.caps.topics || !u.plans.includes(a.plan),
      openIn: u.plans.filter((p) => planHasTopics[p]),
      topics: u.topics.filter((t) => t.active).map(({ id, title, lesson }) => ({ id, title, ready: lesson === "published" || lesson === "both" })),
    }))
    .filter((u) => u.topics.length > 0);
}

export type TopicRow = { id: number; topic: string; unit: string; exam: string; subject: string; grade: number | null; plans: string[]; active: boolean };

export async function getTopic(topicId: unknown): Promise<TopicRow | null> {
  const id = Number(topicId);
  if (!Number.isInteger(id)) return null;
  await seed();
  const { rows } = await q(
    `SELECT t.id, t.title AS topic, u.title AS unit, u.exam, u.subject, u.grade, u.plans, (u.active AND t.active) AS active
     FROM topics t JOIN units u ON u.id = t.unit_id WHERE t.id = $1`, [id]);
  const r = rows[0];
  return r ? { ...r, plans: (json(r.plans) as string[]) || [], grade: r.grade == null ? null : Number(r.grade) } as TopicRow : null;
}

/** Öğrenci bu konuyu açabilir mi? Açamıyorsa nedeni döner. */
export async function topicDenied(a: Access, topicId: unknown): Promise<string | null> {
  if (!a.caps.topics) return "Konu anlatımı paketinde yok.";
  const t = await getTopic(topicId);
  if (!t) return "Konu seçilmedi.";
  if (!t.active) return "Bu konu artık yayında değil.";
  if (!t.plans.includes(a.plan)) return "Bu ünite paketinde yok.";
  return null;
}

/** Canlı konu anlatımı isteği gerçekten bu konuya mı ait? (İstem, seçilen konunun adını taşımalı.) */
export function promptMatches(t: TopicRow, input: string) {
  return input.includes(`Ünite: ${t.unit}`) && input.includes(`Konu: ${t.topic}`);
}

export async function checkTopic(a: Access, topicId: unknown, input: string): Promise<string | null> {
  const denied = await topicDenied(a, topicId);
  if (denied) return denied;
  return promptMatches((await getTopic(topicId))!, input) ? null : "Konu bilgisi eşleşmedi.";
}

/* ---------------- Hazır dersler ---------------- */
export type LessonContent = { work: string; steps: unknown[] };
export type LessonRecord = { notes: string; draft: LessonContent | null; published: LessonContent | null; updatedAt: string | null; publishedAt: string | null };

export async function getLesson(topicId: number): Promise<LessonRecord | null> {
  const { rows } = await q("SELECT * FROM lessons WHERE topic_id = $1", [topicId]);
  const r = rows[0];
  return r ? { notes: r.notes as string, draft: json(r.draft) as LessonContent | null, published: json(r.published) as LessonContent | null,
    updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : null, publishedAt: r.published_at ? new Date(r.published_at).toISOString() : null } : null;
}

/** Kayıtlı içeriğin kabaca doğru biçimde olduğunu denetler (ayrıntılı onarımı tahta sayfası yapar). */
export function validContent(c: any): c is LessonContent {
  return !!c && typeof c === "object" && typeof c.work === "string" && Array.isArray(c.steps) && c.steps.length >= 1 && c.steps.length <= 40
    && c.steps.every((s: any) => s && typeof s.say === "string" && Array.isArray(s.board)) && JSON.stringify(c).length < 400_000;
}

/** action: save (not ve/veya taslak), publish (taslağı yayınla), unpublish (yayından kaldır), discard (taslağı sil) */
export async function updateLesson(topicId: number, action: string, notes?: string, draft?: LessonContent | null) {
  await tx(async (query) => {
    await query("INSERT INTO lessons (topic_id) VALUES ($1) ON CONFLICT DO NOTHING", [topicId]);
    if (notes !== undefined) await query("UPDATE lessons SET notes = $2, updated_at = NOW() WHERE topic_id = $1", [topicId, notes]);
    if (draft !== undefined) await query("UPDATE lessons SET draft = $2, updated_at = NOW() WHERE topic_id = $1", [topicId, draft ? JSON.stringify(draft) : null]);
    if (action === "publish")
      await query("UPDATE lessons SET published = draft, draft = NULL, published_at = NOW(), updated_at = NOW() WHERE topic_id = $1 AND draft IS NOT NULL", [topicId]);
    else if (action === "unpublish")
      await query("UPDATE lessons SET draft = COALESCE(draft, published), published = NULL, published_at = NULL, updated_at = NOW() WHERE topic_id = $1", [topicId]);
    else if (action === "discard")
      await query("UPDATE lessons SET draft = NULL, updated_at = NOW() WHERE topic_id = $1", [topicId]);
  });
  return getLesson(topicId);
}

/* ---------------- Yönetim ---------------- */
type InTopic = { id?: number; title: string; active: boolean };
type InUnit = { id?: number; exam: string; subject: string; grade: number | null; title: string; active: boolean; plans: string[]; topics: InTopic[] };

export function validateUnits(input: any): { ok: true; units: InUnit[] } | { ok: false; message: string } {
  if (!Array.isArray(input) || input.length > 1000) return { ok: false, message: "Geçersiz ünite listesi." };
  const units: InUnit[] = [];
  for (const [i, u] of input.entries()) {
    const title = String(u?.title ?? "").trim();
    const exam = String(u?.exam ?? "LGS").trim() || "LGS";
    const subject = String(u?.subject ?? "").trim();
    const g = u?.grade;
    const grade = g === null || g === "" || g === undefined || g === 0 ? null : Number(g);
    if (!title || title.length > 80) return { ok: false, message: `${i + 1}. ünitenin adı 1–80 karakter olmalı.` };
    if (exam.length > 20) return { ok: false, message: `${title}: sınav adı en fazla 20 karakter olabilir.` };
    if (!subject || subject.length > 60) return { ok: false, message: `${title}: ders adı 1–60 karakter olmalı.` };
    if (grade !== null && (!Number.isInteger(grade) || grade < 1 || grade > 12)) return { ok: false, message: `${title}: sınıf boş ya da 1–12 arasında olmalı.` };
    if (!Array.isArray(u?.topics) || u.topics.length > 60) return { ok: false, message: `${title}: konu listesi geçersiz.` };
    const topics: InTopic[] = [];
    for (const t of u.topics) {
      const tt = String(t?.title ?? "").trim();
      if (!tt) continue;
      if (tt.length > 120) return { ok: false, message: `${title}: konu adı en fazla 120 karakter olabilir.` };
      topics.push({ id: Number.isInteger(t?.id) ? t.id : undefined, title: tt, active: t?.active !== false });
    }
    const plans = Array.isArray(u?.plans) ? [...new Set(u.plans.filter((p: string) => PLAN_IDS.includes(p as never)))] as string[] : [];
    units.push({ id: Number.isInteger(u?.id) ? u.id : undefined, exam, subject, grade, title, active: u?.active !== false, plans, topics });
  }
  return { ok: true, units };
}

/** Tüm kataloğu tek işlemde kaydeder: listede olmayan üniteler ve konular (ve hazır dersleri) silinir. */
export async function saveUnits(units: InUnit[]) {
  await seed();
  await tx(async (query) => {
    const keepUnits: number[] = [];
    for (const [i, u] of units.entries()) {
      let id = u.id;
      const vals = [u.exam, u.subject, u.grade, u.title, i, u.active, JSON.stringify(u.plans)];
      if (id) {
        const { rows } = await query(
          "UPDATE units SET exam=$2, subject=$3, grade=$4, title=$5, sort=$6, active=$7, plans=$8, updated_at=NOW() WHERE id=$1 RETURNING id", [id, ...vals]);
        if (!rows.length) id = undefined;
      }
      if (!id) {
        const { rows } = await query(
          "INSERT INTO units (exam, subject, grade, title, sort, active, plans, updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,NOW()) RETURNING id", vals);
        id = rows[0].id as number;
      }
      keepUnits.push(id);
      const keepTopics: number[] = [];
      for (const [j, t] of u.topics.entries()) {
        let tid = t.id;
        if (tid) {
          const { rows } = await query("UPDATE topics SET title=$3, sort=$4, active=$5 WHERE id=$1 AND unit_id=$2 RETURNING id", [tid, id, t.title, j, t.active]);
          if (!rows.length) tid = undefined;
        }
        if (!tid) {
          const { rows } = await query("INSERT INTO topics (unit_id, title, sort, active) VALUES ($1,$2,$3,$4) RETURNING id", [id, t.title, j, t.active]);
          tid = rows[0].id as number;
        }
        keepTopics.push(tid);
      }
      await query("DELETE FROM topics WHERE unit_id = $1 AND NOT (id = ANY($2::int[]))", [id, keepTopics]);
    }
    await query("DELETE FROM units WHERE NOT (id = ANY($1::int[]))", [keepUnits]);
  });
}
