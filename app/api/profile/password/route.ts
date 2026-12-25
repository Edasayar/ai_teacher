import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { sameOrigin } from "@/lib/http";
import { limited } from "@/lib/ratelimit";
import { changePassword } from "@/lib/profile";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ message: "Geçersiz istek." }, { status: 403 });
  const u = await currentUser();
  if (!u) return NextResponse.json({ message: "Giriş yapmalısın." }, { status: 401 });
  if (limited(req, "pw:" + u.id, 8, 15 * 60_000)) return NextResponse.json({ message: "Çok fazla deneme. Biraz sonra tekrar dene." }, { status: 429 });
  const b = await req.json().catch(() => null);
  const err = await changePassword(u.id, String(b?.current ?? ""), String(b?.next ?? ""));
  if (err) return NextResponse.json({ message: err }, { status: 400 });
  return NextResponse.json({ ok: true });
}
