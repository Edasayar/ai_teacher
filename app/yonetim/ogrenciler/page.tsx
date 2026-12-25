import { q } from "@/lib/db";
import { getPlans } from "@/lib/plans";
import { attendedDays, buildReport, type Schedule, type Slot } from "@/lib/schedule";
import { todayTR, weekStart, addDays } from "@/lib/week";
import StudentTable, { type Row } from "./StudentTable";

export const dynamic = "force-dynamic";

const json = (v: unknown) => (typeof v === "string" ? JSON.parse(v) : v);
const d10 = (v: unknown) => (v == null ? null : v instanceof Date ? v.toISOString().slice(0, 10) : String(v).slice(0, 10));

export default async function Ogrenciler() {
  const today = todayTR(), ws = weekStart(today);
  const [{ rows: users }, { rows: subs }, { rows: scheds }, { rows: last }, { rows: weekUse }, plans] = await Promise.all([
    q("SELECT id, name, email, created_at FROM users ORDER BY created_at DESC LIMIT 1000"),
    q(`SELECT user_id, plan, ends_at FROM subscriptions WHERE starts_at <= NOW() AND ends_at > NOW()`),
    q("SELECT user_id, slots, locked, changed_week::text AS changed_week, created_at, updated_at FROM schedules"),
    q("SELECT user_id, MAX(day)::text AS day FROM usage WHERE count > 0 GROUP BY user_id"),
    q("SELECT user_id, SUM(count) AS n FROM usage WHERE kind = 'question' AND day >= $1::date GROUP BY user_id", [ws]),
    getPlans(),
  ]);
  const ids = users.map((u) => u.id as string);
  const att = await attendedDays(ids, addDays(ws, -7 * 53), today);
  const planOf = new Map<string, { plan: string; ends: string }>();
  for (const s of subs) {
    const cur = planOf.get(s.user_id);
    if (!cur || (s.plan === "pro" && cur.plan !== "pro")) planOf.set(s.user_id, { plan: s.plan, ends: new Date(s.ends_at).toISOString() });
  }
  const schedOf = new Map(scheds.map((s) => [s.user_id, s]));
  const lastOf = new Map(last.map((r) => [r.user_id, d10(r.day)]));
  const useOf = new Map(weekUse.map((r) => [r.user_id, Number(r.n)]));

  const rows: Row[] = users.map((u) => {
    const p = planOf.get(u.id), pl = p ? plans.find((x) => x.id === p.plan) : undefined;
    const s = schedOf.get(u.id);
    const sch: Schedule | null = s ? { slots: (json(s.slots) as Slot[]) || [], locked: !!s.locked, changedWeek: d10(s.changed_week),
      createdAt: new Date(s.created_at).toISOString(), updatedAt: new Date(s.updated_at).toISOString() } : null;
    const r = sch && sch.slots.length ? buildReport(sch, att.get(u.id) || new Set()) : null;
    return {
      id: u.id, name: u.name, email: u.email, joined: new Date(u.created_at).toISOString(),
      plan: p?.plan || null, planName: pl?.name || (p ? p.plan : null), endsAt: p?.ends || null,
      weekUsed: useOf.get(u.id) || 0, weekLimit: pl?.weeklyQuestions || 0,
      slots: sch?.slots || [], locked: !!sch?.locked, lastActive: lastOf.get(u.id) || null,
      report: r ? { done: r.done, total: r.total, missed: r.missed, streak: r.streak, days: r.days.map((x) => ({ d: x.d, status: x.status })) } : null,
    };
  });

  return (
    <>
      <h1>Öğrenciler</h1>
      <p className="lead">Kim programına uyuyor, kim geride kaldı: bu haftaki dersleri, serisi ve son etkinliğiyle. Gerekirse bir öğrencinin programını düzenleyip kilitleyebilirsin.</p>
      <StudentTable rows={rows} today={today} />
    </>
  );
}
