import { NextResponse } from "next/server";
import { student, bad } from "@/lib/guard";
import { limited } from "@/lib/ratelimit";
import { sendParentReport } from "@/lib/notify";
import { baseUrl } from "@/lib/http";

// Veliye özeti şimdi gönder (deneme). Saatte 3 kez.
export async function POST(req: Request) {
  const g = await student(req); if (g.res) return g.res;
  if (limited(req, "parentmail:" + g.u.id, 3, 60 * 60_000)) return bad("Saatte en fazla 3 kez gönderebilirsin.", 429);
  const r = await sendParentReport(g.u, baseUrl(req));
  if (!r) return bad("Önce velinin e-posta adresini kaydet.");
  return NextResponse.json({ ok: true, mode: r.mode });
}
