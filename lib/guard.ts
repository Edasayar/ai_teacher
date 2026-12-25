import { NextResponse } from "next/server";
import { currentUser, currentAdmin, type User } from "./auth";
import { sameOrigin } from "./http";

/** Oturum (ve yazma isteklerinde aynı site) kontrolü. Hata varsa hazır cevap döner. */
export async function student(req: Request, write = true): Promise<{ u: User; res?: undefined } | { u?: undefined; res: NextResponse }> {
  if (write && !sameOrigin(req)) return { res: NextResponse.json({ message: "Geçersiz istek." }, { status: 403 }) };
  const u = await currentUser();
  if (!u) return { res: NextResponse.json({ message: "Giriş yapmalısın." }, { status: 401 }) };
  return { u };
}
export async function admin(req: Request): Promise<{ u: User; res?: undefined } | { u?: undefined; res: NextResponse }> {
  if (!sameOrigin(req) || !req.headers.get("origin")) return { res: NextResponse.json({ message: "Geçersiz istek." }, { status: 403 }) };
  const u = await currentAdmin();
  if (!u) return { res: NextResponse.json({ message: "Yetkin yok." }, { status: 403 }) };
  return { u };
}
export const bad = (message: string, status = 400) => NextResponse.json({ message }, { status });
