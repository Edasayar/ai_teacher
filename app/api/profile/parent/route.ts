import { NextResponse } from "next/server";
import { student, bad } from "@/lib/guard";
import { saveParent } from "@/lib/notify";

export async function PUT(req: Request) {
  const g = await student(req); if (g.res) return g.res;
  const b = await req.json().catch(() => ({}));
  const err = await saveParent(g.u.id, { email: b?.email, weekly: b?.weekly });
  return err ? bad(err) : NextResponse.json({ ok: true });
}
