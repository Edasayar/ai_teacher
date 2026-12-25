import { createSession, createUser, findUserByEmail } from "@/lib/auth";
import { back, safeNext, sameOrigin } from "@/lib/http";
import { limited } from "@/lib/ratelimit";
import { q } from "@/lib/db";
import { GRADES, GOALS } from "@/lib/profile";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return new Response("Geçersiz istek.", { status: 403 });
  if (limited(req, "register", 10, 60 * 60_000)) return back(req, "/kayit", { hata: "Çok fazla deneme. Biraz sonra tekrar dene." });
  const f = await req.formData();
  const name = String(f.get("name") || "").trim().slice(0, 80);
  const email = String(f.get("email") || "").trim().toLowerCase().slice(0, 160);
  const password = String(f.get("password") || "");
  const consent = f.get("consent") === "on";
  const terms = f.get("terms") === "on";
  const next = safeNext(String(f.get("next") || ""));
  const grade = String(f.get("grade") || ""), goal = String(f.get("goal") || "");

  if (name.length < 2) return back(req, "/kayit", { hata: "Adını yaz.", next });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return back(req, "/kayit", { hata: "Geçerli bir e-posta yaz.", next });
  if (password.length < 8) return back(req, "/kayit", { hata: "Şifre en az 8 karakter olmalı.", next });
  if (!terms) return back(req, "/kayit", { hata: "Devam etmek için kullanım koşullarını ve aydınlatma metnini onayla.", next });
  if (!consent) return back(req, "/kayit", { hata: "18 yaşından küçüksen velinin onayıyla kaydolmalısın; lütfen onay kutusunu işaretle.", next });
  if (await findUserByEmail(email)) return back(req, "/giris", { hata: "Bu e-postayla zaten bir hesap var, giriş yap.", next });

  const id = await createUser(email, name, password, consent);
  // İsteğe bağlı: sınıf ve hedef (anlatım seviyesi ve konu sırası için); profilden sonra da değiştirilebilir.
  const g = (GRADES as readonly string[]).includes(grade) ? grade : null, h = (GOALS as readonly string[]).includes(goal) ? goal : null;
  if (g || h) await q("UPDATE users SET grade = $2, goal = $3 WHERE id = $1", [id, g, h]);
  await createSession(id);
  return back(req, next || "/uygulama");
}
