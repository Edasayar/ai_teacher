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
  weeklyQuestions: number;
  streakBonus: number;     // ödül: programına önceki hafta eksiksiz uyan öğrenciye bu hafta eklenen soru hakkı (0 = kapalı)
  scheduleDays: number;    // programda seçilebilecek en fazla gün
  badge: string;           // fiyat kartının üstündeki etiket (boş olabilir)
  caps: Caps;
  features: string[];      // fiyat kartında gösterilen maddeler
  active: boolean;         // kapalıysa satışa çıkmaz
  updatedAt: string | null;
};

const DEFAULT_BONUS: Record<PlanId, number> = { standard: 5, pro: 10 };
const defaultCaps = (id: PlanId): Caps => ({ solve: true, photo: true, interrupt: true, practice: true, topics: id === "pro" });

let seeded: Promise<void> | null = null;
function seed() {
  const g = globalThis as unknown as { __planSeed?: Promise<void> };
  if (!g.__planSeed) {
    g.__planSeed = (async () => {
      for (const [i, id] of PLAN_IDS.entries()) {
        const d = DEFAULTS[id];
        await q(
          `INSERT INTO plans (id, name, price, days, daily_questions, weekly_questions, schedule_only, streak_bonus, badge, caps, features, active, sort)
           VALUES ($1, $2, $3, $4, 0, $5, FALSE, $6, $7, $8, $9, TRUE, $10) ON CONFLICT (id) DO NOTHING`,
          [id, d.name, d.price, PLAN_DAYS, d.weeklyQuestions, DEFAULT_BONUS[id], id === "pro" ? "Konu anlatımı dahil" : "",
           JSON.stringify(defaultCaps(id)), JSON.stringify(d.features), i]);
      }
      // Günlük haktan haftalığa geçiş (bir kez): Standart 40, Pro 80 soru/hafta; Standart yalnızca ders günlerinde.
      const { rows: done } = await q("SELECT 1 FROM app_meta WHERE key = 'plans_weekly'");
      if (!done.length) {
        for (const id of PLAN_IDS)
          await q("UPDATE plans SET weekly_questions = $2, schedule_only = $3 WHERE id = $1 AND weekly_questions IS NULL",
            [id, DEFAULTS[id].weeklyQuestions, id === "standard"]);
        await q(`UPDATE plans SET features = REPLACE(features::text, 'Daha fazla günlük soru hakkı', 'Daha fazla haftalık soru hakkı')::jsonb
                 WHERE features::text LIKE '%Daha fazla günlük soru hakkı%'`);
        await q("INSERT INTO app_meta (key, value) VALUES ('plans_weekly', '1') ON CONFLICT DO NOTHING");
      }
      // Ders günü kısıtı kaldırıldı, yerine seri ödülü geldi (bir kez): programına uyana sonraki hafta ek soru hakkı.
      const { rows: bonusDone } = await q("SELECT 1 FROM app_meta WHERE key = 'plans_bonus'");
      if (!bonusDone.length) {
        for (const id of PLAN_IDS)
          await q("UPDATE plans SET schedule_only = FALSE, streak_bonus = COALESCE(streak_bonus, $2) WHERE id = $1", [id, DEFAULT_BONUS[id]]);
        await q("INSERT INTO app_meta (key, value) VALUES ('plans_bonus', '1') ON CONFLICT DO NOTHING");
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
    id: r.id, name: r.name, price: Number(r.price), days: Number(r.days), weeklyQuestions: Number(r.weekly_questions ?? 40), streakBonus: Number(r.streak_bonus ?? DEFAULT_BONUS[r.id as PlanId] ?? 0), scheduleDays: Number(r.schedule_days ?? 5),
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
  const price = Number(input?.price), days = Number(input?.days), weeklyQuestions = Number(input?.weeklyQuestions);
  const scheduleDays = Number(input?.scheduleDays ?? 5), streakBonus = Number(input?.streakBonus ?? 0);
  const badge = String(input?.badge ?? "").trim();
  const features = Array.isArray(input?.features) ? input.features.map((f: unknown) => String(f ?? "").trim()).filter(Boolean) : [];
  const caps = {} as Caps;
  for (const c of CAPABILITIES) caps[c.key] = input?.caps?.[c.key] === true;
  if (!name || name.length > 40) return { ok: false, message: "Paket adı 1–40 karakter olmalı." };
  if (!Number.isFinite(price) || price < 1 || price > 100000) return { ok: false, message: "Fiyat 1 ile 100.000 TL arasında olmalı." };
  if (!Number.isInteger(days) || days < 1 || days > 366) return { ok: false, message: "Süre 1–366 gün arasında olmalı." };
  if (!Number.isInteger(weeklyQuestions) || weeklyQuestions < 1 || weeklyQuestions > 5000) return { ok: false, message: "Haftalık soru hakkı 1–5000 arasında olmalı." };
  if (!Number.isInteger(scheduleDays) || scheduleDays < 1 || scheduleDays > 7) return { ok: false, message: "Programdaki gün sayısı 1–7 arasında olmalı." };
  if (!Number.isInteger(streakBonus) || streakBonus < 0 || streakBonus > 1000) return { ok: false, message: "Seri ödülü 0–1000 soru arasında olmalı." };
  if (badge.length > 40) return { ok: false, message: "Etiket en fazla 40 karakter olabilir." };
  if (features.length > 15 || features.some((f: string) => f.length > 120)) return { ok: false, message: "En fazla 15 madde, her biri en fazla 120 karakter." };
  if (!caps.solve && !caps.photo && !caps.topics) return { ok: false, message: "Pakette en az bir ana yetki (soru çözümü, fotoğraflı soru ya da konu anlatımı) açık olmalı." };
  return { ok: true, plan: { name, price: Math.round(price * 100) / 100, days, weeklyQuestions, streakBonus, scheduleDays, badge, caps, features, active: input?.active !== false } };
}

export async function savePlan(id: PlanId, p: Omit<Plan, "id" | "updatedAt">) {
  await seed();
  await q(
    `UPDATE plans SET name = $2, price = $3, days = $4, weekly_questions = $5, streak_bonus = $6, schedule_days = $7,
       badge = $8, caps = $9, features = $10, active = $11, updated_at = NOW()
     WHERE id = $1`,
    [id, p.name, p.price, p.days, p.weeklyQuestions, p.streakBonus, p.scheduleDays, p.badge, JSON.stringify(p.caps), JSON.stringify(p.features), p.active]);
}
