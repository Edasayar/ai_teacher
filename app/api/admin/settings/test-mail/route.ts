import { NextResponse } from "next/server";
import { admin, bad } from "@/lib/guard";
import { sendMail, layout } from "@/lib/mail";

export async function POST(req: Request) {
  const g = await admin(req); if (g.res) return g.res;
  try {
    const r = await sendMail({ to: g.u.email, subject: "Deneme e-postası", text: "E-posta ayarların çalışıyor.",
      html: layout("Deneme e-postası", "<p>E-posta ayarların çalışıyor.</p>", "Yönetim › Ayarlar sayfasından gönderildi.") });
    return NextResponse.json({ ok: true, mode: r.mode });
  } catch (e: any) { return bad("Gönderilemedi: " + (e?.message || e)); }
}
