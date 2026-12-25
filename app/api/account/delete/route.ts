import { NextResponse } from "next/server";
import { student, bad } from "@/lib/guard";
import { limited } from "@/lib/ratelimit";
import { deleteAccount } from "@/lib/account";
import { destroySession } from "@/lib/auth";

export async function POST(req: Request) {
  const g = await student(req); if (g.res) return g.res;
  if (limited(req, "del:" + g.u.id, 5, 15 * 60_000)) return bad("Çok fazla deneme. Biraz sonra tekrar dene.", 429);
  const b = await req.json().catch(() => ({}));
  if (String(b?.confirm || "").trim().toLocaleUpperCase("tr-TR") !== "SİL") return bad("Onaylamak için kutuya SİL yaz.");
  const err = await deleteAccount(g.u.id, String(b?.password || ""));
  if (err) return bad(err);
  await destroySession().catch(() => {});
  return NextResponse.json({ ok: true });
}
