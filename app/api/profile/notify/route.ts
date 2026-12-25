import { NextResponse } from "next/server";
import { student } from "@/lib/guard";
import { savePrefs } from "@/lib/notify";

export async function PUT(req: Request) {
  const g = await student(req); if (g.res) return g.res;
  const b = await req.json().catch(() => ({}));
  const pick = (k: string) => (typeof b?.[k] === "boolean" ? b[k] : undefined);
  return NextResponse.json({ ok: true, prefs: await savePrefs(g.u.id, { lesson: pick("lesson"), late: pick("late"), email: pick("email") }) });
}
