import { createSession, findUserByEmail, verifyPassword } from "@/lib/auth";
import { back, safeNext, sameOrigin } from "@/lib/http";
import { limited } from "@/lib/ratelimit";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return new Response("Geçersiz istek.", { status: 403 });
  const f = await req.formData();
  const email = String(f.get("email") || "").trim().toLowerCase();
  const password = String(f.get("password") || "");
  const next = safeNext(String(f.get("next") || ""));
  if (limited(req, "login", 20, 15 * 60_000)) return back(req, "/giris", { hata: "Çok fazla deneme. 15 dakika sonra tekrar dene.", next });
  const u = await findUserByEmail(email);
  if (!u || !(await verifyPassword(password, u.password_hash))) return back(req, "/giris", { hata: "E-posta ya da şifre hatalı.", next });
  await createSession(u.id);
  return back(req, next || "/uygulama");
}
