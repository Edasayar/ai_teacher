import { NextResponse } from "next/server";
import { admin, bad } from "@/lib/guard";
import { saveExamDates, validateExamDates } from "@/lib/settings";

export async function PUT(req: Request) {
  const g = await admin(req); if (g.res) return g.res;
  const v = validateExamDates((await req.json().catch(() => ({})))?.examDates);
  if (!v.ok) return bad(v.message);
  await saveExamDates(v.dates);
  return NextResponse.json({ ok: true });
}
