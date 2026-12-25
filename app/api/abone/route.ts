import { NextResponse } from "next/server";
import { bad } from "@/lib/guard";
import { sameOrigin, baseUrl, clientIp } from "@/lib/http";
import { limited } from "@/lib/ratelimit";
import { subscribe, validEmail } from "@/lib/newsletter";

// Anasayfadaki "Abone ol" formu. Onay e-postası gönderir; bağlantıya tıklanınca abonelik başlar.
export async function POST(req: Request) {
  if (!sameOrigin(req) || !req.headers.get("origin")) return bad("Geçersiz istek.", 403);
  if (limited(req, "abone", 5, 10 * 60_000)) return bad("Çok fazla deneme yaptın, biraz sonra tekrar dene.", 429);
  const b = await req.json().catch(() => ({}));
  const email = String(b.email || "").trim().toLowerCase();
  if (!validEmail(email)) return bad("Geçerli bir e-posta adresi yaz.");
  if (b.consent !== true) return bad("Abone olmak için onay kutusunu işaretle.");
  try {
    const r = await subscribe(email, clientIp(req), baseUrl(req));
    return NextResponse.json({ ok: true, state: r });
  } catch (e) {
    console.error("[bülten]", e);
    return bad("Şu an abone olunamadı, biraz sonra tekrar dene.", 500);
  }
}
