import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { getSchedule, maxDaysFor, saveByStudent, validateSlots, weekReport } from "@/lib/schedule";
import { todayTR, weekStart } from "@/lib/week";

export const dynamic = "force-dynamic";

const sameHost = (req: Request) => {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  try { return !!origin && new URL(origin).host === host; } catch { return false; }
};

async function state(userId: string) {
  const s = await getSchedule(userId);
  const maxDays = await maxDaysFor(userId);
  const thisWeek = weekStart(todayTR());
  const canChange = !s || (!s.locked && s.changedWeek !== thisWeek);
  const reason = !s ? null : s.locked ? "locked" : s.changedWeek === thisWeek ? "changed_this_week" : null;
  return { schedule: s, report: await weekReport(userId, s), maxDays, canChange, reason };
}

// Öğrenci: programını ve bu haftaki durumunu getirir.
export async function GET() {
  const u = await currentUser();
  if (!u) return NextResponse.json({ message: "Giriş yapmalısın." }, { status: 401 });
  return NextResponse.json(await state(u.id));
}

// Öğrenci: programını kaydeder (otomatik onaylanır; haftada bir değiştirilebilir).
export async function PUT(req: Request) {
  if (!sameHost(req)) return NextResponse.json({ message: "Geçersiz istek." }, { status: 403 });
  const u = await currentUser();
  if (!u) return NextResponse.json({ message: "Giriş yapmalısın." }, { status: 401 });
  const body = await req.json().catch(() => null);
  const v = validateSlots(body?.slots, await maxDaysFor(u.id));
  if (!v.ok) return NextResponse.json({ message: v.message }, { status: 400 });
  const err = await saveByStudent(u.id, v.slots);
  if (err) return NextResponse.json({ message: err }, { status: 409 });
  return NextResponse.json({ ok: true, ...(await state(u.id)) });
}
