// Paketler veritabanında durur; yönetici panelinden (/yonetim/paketler) düzenlenir.
// İlk açılışta lib/config.ts'teki varsayılanlarla doldurulur.
import { q } from "./db";
import { PLANS as DEFAULTS, PLAN_DAYS, type PlanId } from "./config";

export const PLAN_IDS: PlanId[] = ["standard", "pro"];

// Kodun gerçekten uyguladığı yetkiler. Pakette kapalı olan yetki sunucuda engellenir.
export const CAPABILITIES = [
  { key: "solve", label: "Soru çözümü", desc: "Yazarak sorulan soruyu tahtada adım adım, sesli çözer." },
  { key: "photo", label: "Fotoğraflı ve görselli soru", desc: "Sorunun fotoğrafını yükleyebilir; görsel tahtaya yansıtılır ve üzerinde işaretlenir." },
  { key: "interrupt", label: "Araya girip soru sorma", desc: "Anlatım sırasında sesle ya da yazarak soru sorabilir." },
  { key: "practice", label: "Benzer soru", desc: "Çözüm bitince benzer bir soruyla pekiştirir." },
  { key: "topics", label: "Konu anlatımı", desc: "Ünite ünite, konu konu tahtada ders anlatımı." },
] as const;
export type CapKey = (typeof CAPABILITIES)[number]["key"];
export type Caps = Record<CapKey, boolean>;

export type Plan = {
  id: PlanId;
  name: string;
  price: number;
  days: number;
  dailyQuestions: number;
  badge: string;           // fiyat kartının üstündeki etiket (boş olabilir)
  caps: Caps;
  features: string[];      // fiyat kartında gösterilen maddeler
  active: boolean;         // kapalıysa satışa çıkmaz
  updatedAt: string | null;
};

const defaultCaps = (id: PlanId): Caps => ({ solve: true, photo: true, interrupt: true, practice: true, topics: id === "pro" });

let seeded: Promise<void> | null = null;
function seed() {
  const g = globalThis as unknown as { __planSeed?: Promise<void> };
  if (!g.__planSeed) {
    g.__planSeed = (async () => {
      for (const [i, id] of PLAN_IDS.entries()) {
        const d = DEFAULTS[id];
        await q(
          `INSERT INTO plans (id, name, price, days, daily_questions, badge, caps, features, active, sort)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE, $9) ON CONFLICT (id) DO NOTHING`,
          [id, d.name, d.price, PLAN_DAYS, d.dailyQuestions, id === "pro" ? "Konu anlatımı dahil" : "",
           JSON.stringify(defaultCaps(id)), JSON.stringify(d.features), i]);
      }
      // Eski kurulumlarda Pro kartındaki "8. sınıf matematik" ifadesini güncelle (yönetici değiştirdiyse dokunmaz).
      await q(`UPDATE plans SET features = REPLACE(features::text, '(8. sınıf matematik)', '(LGS ve TYT/AYT)')::jsonb
               WHERE features::text LIKE '%(8. sınıf matematik)%'`);
    })().catch((e) => { g.__planSeed = undefined; throw e; });
  }
  seeded = g.__planSeed;
  return seeded;
}

const json = (v: unknown) => (typeof v === "string" ? JSON.parse(v) : v);

function toPlan(r: Record<string, any>): Plan {
  const caps = { ...defaultCaps(r.id), ...(json(r.caps) || {}) } as Caps;
  return {
    id: r.id, name: r.name, price: Number(r.price), days: Number(r.days), dailyQuestions: Number(r.daily_questions),
    badge: r.badge || "", caps, features: (json(r.features) || []) as string[], active: !!r.active,
    updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : null,
  };
}

export async function getPlans(): Promise<Plan[]> {
  await seed();
  const { rows } = await q("SELECT * FROM plans ORDER BY sort, id");
  return rows.map(toPlan).filter((p) => PLAN_IDS.includes(p.id));
}

export async function getPlan(id: string): Promise<Plan | undefined> {
  if (!PLAN_IDS.includes(id as PlanId)) return undefined;
  await seed();
  const { rows } = await q("SELECT * FROM plans WHERE id = $1", [id]);
  return rows[0] ? toPlan(rows[0]) : undefined;
}

/** Yönetici formundan gelen veriyi doğrular. Hata varsa mesaj döner. */
export function validatePlan(input: any): { ok: true; plan: Omit<Plan, "id" | "updatedAt"> } | { ok: false; message: string } {
  const name = String(input?.name ?? "").trim();
  const price = Number(input?.price), days = Number(input?.days), dailyQuestions = Number(input?.dailyQuestions);
  const badge = String(input?.badge ?? "").trim();
  const features = Array.isArray(input?.features) ? input.features.map((f: unknown) => String(f ?? "").trim()).filter(Boolean) : [];
  const caps = {} as Caps;
  for (const c of CAPABILITIES) caps[c.key] = input?.caps?.[c.key] === true;
  if (!name || name.length > 40) return { ok: false, message: "Paket adı 1–40 karakter olmalı." };
  if (!Number.isFinite(price) || price < 1 || price > 100000) return { ok: false, message: "Fiyat 1 ile 100.000 TL arasında olmalı." };
  if (!Number.isInteger(days) || days < 1 || days > 366) return { ok: false, message: "Süre 1–366 gün arasında olmalı." };
  if (!Number.isInteger(dailyQuestions) || dailyQuestions < 1 || dailyQuestions > 1000) return { ok: false, message: "Günlük soru hakkı 1–1000 arasında olmalı." };
  if (badge.length > 40) return { ok: false, message: "Etiket en fazla 40 karakter olabilir." };
  if (features.length > 15 || features.some((f: string) => f.length > 120)) return { ok: false, message: "En fazla 15 madde, her biri en fazla 120 karakter." };
  if (!caps.solve && !caps.photo && !caps.topics) return { ok: false, message: "Pakette en az bir ana yetki (soru çözümü, fotoğraflı soru ya da konu anlatımı) açık olmalı." };
  return { ok: true, plan: { name, price: Math.round(price * 100) / 100, days, dailyQuestions, badge, caps, features, active: input?.active !== false } };
}

export async function savePlan(id: PlanId, p: Omit<Plan, "id" | "updatedAt">) {
  await seed();
  await q(
    `UPDATE plans SET name = $2, price = $3, days = $4, daily_questions = $5, badge = $6, caps = $7, features = $8, active = $9, updated_at = NOW()
     WHERE id = $1`,
    [id, p.name, p.price, p.days, p.dailyQuestions, p.badge, JSON.stringify(p.caps), JSON.stringify(p.features), p.active]);
}
