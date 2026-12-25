import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { getAccess } from "@/lib/access";
import { getPlans } from "@/lib/plans";
import { unitsFor } from "@/lib/units";
import { weekReport } from "@/lib/schedule";
import { getProfile } from "@/lib/profile";

export const dynamic = "force-dynamic";

// Uygulama sayfası: kullanıcının paketi, kalan hakkı ve konu anlatımı kataloğu (kilit durumuyla)
export async function GET() {
  const u = await currentUser();
  if (!u) return NextResponse.json({ loggedIn: false }, { status: 401 });
  const a = await getAccess(u);
  const plans = await getPlans();
  const units = await unitsFor(a, Object.fromEntries(plans.map((p) => [p.id, p.caps.topics && p.active])));
  const planNames = Object.fromEntries(plans.map((p) => [p.id, p.name]));
  const r = await weekReport(u.id);
  const lesson = r ? { today: r.today, done: r.done, total: r.total, missed: r.missed, streak: r.streak } : null;
  const prof = await getProfile(u.id);
  return NextResponse.json({ loggedIn: true, name: u.name, grade: prof?.grade || null, goal: prof?.goal || null, isAdmin: u.isAdmin, ...a, units, planNames, lesson });
}
