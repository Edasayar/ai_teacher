import { NextResponse } from "next/server";
import { admin, bad } from "@/lib/guard";
import { currentAdmin } from "@/lib/auth";
import { baseUrl } from "@/lib/http";
import { checkCampaign, sendTest, startCampaign, listCampaigns, subCounts } from "@/lib/newsletter";

export async function GET() {
  if (!(await currentAdmin())) return bad("Yetkin yok.", 403);
  return NextResponse.json({ campaigns: await listCampaigns(), counts: await subCounts() });
}

// mode "test": yalnızca yöneticiye deneme e-postası; mode "all": tüm aktif abonelere gönderim başlatır.
export async function POST(req: Request) {
  const g = await admin(req); if (g.res) return g.res;
  const b = await req.json().catch(() => ({}));
  const c = { subject: String(b.subject || ""), body: String(b.body || ""), linkUrl: String(b.linkUrl || "").trim() || undefined, linkText: String(b.linkText || "").trim() || undefined };
  const err = checkCampaign(c); if (err) return bad(err);
  try {
    if (b.mode === "test") { const r = await sendTest(g.u.email, c, baseUrl(req)); return NextResponse.json({ ok: true, mode: r.mode, to: g.u.email }); }
    if (b.mode !== "all") return bad("Geçersiz işlem.");
    if ((await subCounts()).active === 0) return bad("Henüz onaylı abone yok.");
    const id = await startCampaign(c, g.u.id, baseUrl(req));
    return NextResponse.json({ ok: true, id });
  } catch (e: any) { return bad("Gönderilemedi: " + (e?.message || e)); }
}
