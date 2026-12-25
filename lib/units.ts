// Konu anlatımı kataloğu: üniteler ve konular veritabanında durur, /yonetim/uniteler'den düzenlenir.
// Bir ünitenin açık olması için iki şart var:
//   1) öğrencinin paketinde "Konu anlatımı" yetkisi açık olmalı,
//   2) ünite o pakete açılmış olmalı (units.plans).
import { q, tx } from "./db";
import { PLAN_IDS } from "./plans";
import type { Access } from "./access";

export type Topic = { id: number; title: string; active: boolean };
export type Unit = { id: number; subject: string; grade: number; title: string; active: boolean; plans: string[]; topics: Topic[] };

/** Öğrenciye gösterilen hâli: kilitliyse nedeni ve hangi paketlerin açtığı yazar. */
export type StudentUnit = { id: number; subject: string; grade: number; title: string; locked: boolean; openIn: string[]; topics: { id: number; title: string }[] };

const SEED: [string, string[]][] = [
  ["Çarpanlar ve Katlar", ["Çarpanları bulma ve asal çarpanlara ayırma", "EBOB ve EKOK", "Aralarında asal sayılar ve problemler"]],
  ["Üslü İfadeler", ["Tam sayıların tam sayı kuvvetleri", "Üslü ifadelerle işlemler", "10'un kuvvetleri ve bilimsel gösterim"]],
  ["Kareköklü İfadeler", ["Tam kare sayılar ve karekök", "Kareköklü ifadeyi a√b biçiminde yazma", "Kareköklü ifadelerle işlemler", "Gerçek sayılar"]],
  ["Veri Analizi", ["Çizgi ve sütun grafikleri", "Grafikler arası dönüşüm ve yorumlama"]],
  ["Basit Olayların Olma Olasılığı", ["Olası durumlar ve eşit şanslı olaylar", "Basit olayların olasılığını hesaplama"]],
  ["Cebirsel İfadeler ve Özdeşlikler", ["Cebirsel ifadelerle çarpma", "Özdeşlikler", "Çarpanlara ayırma"]],
  ["Doğrusal Denklemler", ["Birinci dereceden bir bilinmeyenli denklemler", "Koordinat sistemi ve doğrusal ilişkiler", "Doğrunun eğimi"]],
  ["Eşitsizlikler", ["Birinci dereceden eşitsizlikler", "Eşitsizlikleri sayı doğrusunda gösterme"]],
  ["Üçgenler", ["Kenarortay, açıortay ve yükseklik", "Üçgen eşitsizliği", "Pisagor bağıntısı"]],
  ["Eşlik ve Benzerlik", ["Eşlik", "Benzerlik ve benzerlik oranı"]],
  ["Dönüşüm Geometrisi", ["Öteleme", "Yansıma", "Ardışık dönüşümler"]],
  ["Geometrik Cisimler", ["Dik prizmalar", "Dik dairesel silindir", "Dik piramit ve dik koni"]],
];

// İlk açılışta 8. sınıf LGS matematik ünitelerini yükler. Bir kez yapılır; yönetici hepsini silse de geri gelmez.
function seed() {
  const g = globalThis as unknown as { __unitSeed?: Promise<void> };
  if (!g.__unitSeed) {
    g.__unitSeed = tx(async (query) => {
      const { rows } = await query("SELECT 1 FROM app_meta WHERE key = 'units_seeded'");
      if (rows.length) return;
      await query("INSERT INTO app_meta (key, value) VALUES ('units_seeded', '1') ON CONFLICT DO NOTHING");
      const { rows: any } = await query("SELECT 1 FROM units LIMIT 1");
      if (any.length) return;
      for (const [i, [title, topics]] of SEED.entries()) {
        const { rows: [u] } = await query("INSERT INTO units (title, sort) VALUES ($1, $2) RETURNING id", [title, i]);
        for (const [j, t] of topics.entries()) await query("INSERT INTO topics (unit_id, title, sort) VALUES ($1, $2, $3)", [u.id, t, j]);
      }
    }).catch((e) => { g.__unitSeed = undefined; throw e; });
  }
  return g.__unitSeed;
}

const json = (v: unknown) => (typeof v === "string" ? JSON.parse(v) : v);

export async function getUnits(): Promise<Unit[]> {
  await seed();
  const { rows: us } = await q("SELECT * FROM units ORDER BY sort, id");
  const { rows: ts } = await q("SELECT * FROM topics ORDER BY sort, id");
  return us.map((u) => ({
    id: u.id, subject: u.subject, grade: Number(u.grade), title: u.title, active: !!u.active,
    plans: ((json(u.plans) as string[]) || []).filter((p) => PLAN_IDS.includes(p as never)),
    topics: ts.filter((t) => t.unit_id === u.id).map((t) => ({ id: t.id, title: t.title, active: !!t.active })),
  }));
}

/** Öğrencinin göreceği liste: yalnızca yayındaki üniteler ve konular, kilit durumuyla. */
export async function unitsFor(a: Access, planHasTopics: Record<string, boolean>): Promise<StudentUnit[]> {
  return (await getUnits())
    .filter((u) => u.active)
    .map((u) => ({
      id: u.id, subject: u.subject, grade: u.grade, title: u.title,
      locked: !a.caps.topics || !u.plans.includes(a.plan),
      openIn: u.plans.filter((p) => planHasTopics[p]),
      topics: u.topics.filter((t) => t.active).map(({ id, title }) => ({ id, title })),
    }))
    .filter((u) => u.topics.length > 0);
}

/** Konu anlatımı isteği gerçekten öğrencinin açık bir konusuna mı ait? */
export async function checkTopic(a: Access, topicId: unknown, input: string): Promise<string | null> {
  const id = Number(topicId);
  if (!Number.isInteger(id)) return "Konu seçilmedi.";
  const { rows } = await q(
    `SELECT t.title AS topic, u.title AS unit, u.plans, u.active AS ua, t.active AS ta
     FROM topics t JOIN units u ON u.id = t.unit_id WHERE t.id = $1`, [id]);
  const r = rows[0];
  if (!r || !r.ua || !r.ta) return "Bu konu artık yayında değil.";
  if (!((json(r.plans) as string[]) || []).includes(a.plan)) return "Bu ünite paketinde yok.";
  // İstem, seçilen konunun adını taşımalı (başka bir konunun istenmesini engeller).
  if (!input.includes(`Ünite: ${r.unit}`) || !input.includes(`Konu: ${r.topic}`)) return "Konu bilgisi eşleşmedi.";
  return null;
}

/* ---------------- Yönetim ---------------- */
type InTopic = { id?: number; title: string; active: boolean };
type InUnit = { id?: number; subject: string; grade: number; title: string; active: boolean; plans: string[]; topics: InTopic[] };

export function validateUnits(input: any): { ok: true; units: InUnit[] } | { ok: false; message: string } {
  if (!Array.isArray(input) || input.length > 200) return { ok: false, message: "Geçersiz ünite listesi." };
  const units: InUnit[] = [];
  for (const [i, u] of input.entries()) {
    const title = String(u?.title ?? "").trim();
    const subject = String(u?.subject ?? "Matematik").trim() || "Matematik";
    const grade = Number(u?.grade ?? 8);
    if (!title || title.length > 80) return { ok: false, message: `${i + 1}. ünitenin adı 1–80 karakter olmalı.` };
    if (subject.length > 40) return { ok: false, message: `${title}: ders adı en fazla 40 karakter olabilir.` };
    if (!Number.isInteger(grade) || grade < 1 || grade > 12) return { ok: false, message: `${title}: sınıf 1–12 arasında olmalı.` };
    if (!Array.isArray(u?.topics) || u.topics.length > 40) return { ok: false, message: `${title}: konu listesi geçersiz.` };
    const topics: InTopic[] = [];
    for (const t of u.topics) {
      const tt = String(t?.title ?? "").trim();
      if (!tt) continue;
      if (tt.length > 120) return { ok: false, message: `${title}: konu adı en fazla 120 karakter olabilir.` };
      topics.push({ id: Number.isInteger(t?.id) ? t.id : undefined, title: tt, active: t?.active !== false });
    }
    const plans = Array.isArray(u?.plans) ? [...new Set(u.plans.filter((p: string) => PLAN_IDS.includes(p as never)))] as string[] : [];
    units.push({ id: Number.isInteger(u?.id) ? u.id : undefined, subject, grade, title, active: u?.active !== false, plans, topics });
  }
  return { ok: true, units };
}

/** Tüm kataloğu tek işlemde kaydeder: listede olmayan üniteler ve konular silinir. */
export async function saveUnits(units: InUnit[]) {
  await seed();
  await tx(async (query) => {
    const keepUnits: number[] = [];
    for (const [i, u] of units.entries()) {
      let id = u.id;
      if (id) {
        const { rows } = await query(
          "UPDATE units SET subject=$2, grade=$3, title=$4, sort=$5, active=$6, plans=$7, updated_at=NOW() WHERE id=$1 RETURNING id",
          [id, u.subject, u.grade, u.title, i, u.active, JSON.stringify(u.plans)]);
        if (!rows.length) id = undefined;
      }
      if (!id) {
        const { rows } = await query(
          "INSERT INTO units (subject, grade, title, sort, active, plans, updated_at) VALUES ($1,$2,$3,$4,$5,$6,NOW()) RETURNING id",
          [u.subject, u.grade, u.title, i, u.active, JSON.stringify(u.plans)]);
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
