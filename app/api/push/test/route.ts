import { NextResponse } from "next/server";
import { student, bad } from "@/lib/guard";
import { limited } from "@/lib/ratelimit";
import { sendPush } from "@/lib/push";
import { baseUrl } from "@/lib/http";

export async function POST(req: Request) {
  const g = await student(req); if (g.res) return g.res;
  if (limited(req, "pushtest:" + g.u.id, 5, 10 * 60_000)) return bad("Biraz bekleyip tekrar dene.", 429);
  const r = await sendPush(g.u.id, { title: "Bildirimler açık 🎉", body: "Ders saatinden 10 dakika önce sana böyle haber vereceğim.", url: `${baseUrl(req)}/profil`, tag: "test" });
  if (r.sent) return NextResponse.json({ ok: true, devices: r.sent });
  return bad(r.failed ? "Bildirim servisine ulaşılamadı; biraz sonra tekrar dene." : "Bu hesapta bildirim açık bir cihaz yok.");
}
