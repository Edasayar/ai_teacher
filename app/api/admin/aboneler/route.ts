import { NextResponse } from "next/server";
import { admin, bad } from "@/lib/guard";
import { currentAdmin } from "@/lib/auth";
import { listSubs, deleteSub } from "@/lib/newsletter";

const LABEL = { active: "Aktif", pending: "Onay bekliyor", unsub: "Ayrıldı" } as const;
const csvCell = (s: string) => `"${s.replace(/"/g, '""')}"`;

// Abone listesini CSV olarak indir (Excel'de Türkçe karakterler bozulmasın diye BOM eklenir).
export async function GET() {
  if (!(await currentAdmin())) return bad("Yetkin yok.", 403);
  const subs = await listSubs();
  const lines = ["E-posta;Durum;Kayıt;Onay;Ayrılma", ...subs.map((s) => [s.email, LABEL[s.status], s.createdAt, s.confirmedAt || "", s.unsubAt || ""].map(csvCell).join(";"))];
  return new NextResponse("\uFEFF" + lines.join("\r\n"), { headers: { "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="aboneler-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "no-store" } });
}

export async function DELETE(req: Request) {
  const g = await admin(req); if (g.res) return g.res;
  const b = await req.json().catch(() => ({}));
  if (!b.email) return bad("E-posta eksik.");
  await deleteSub(String(b.email));
  return NextResponse.json({ ok: true });
}
