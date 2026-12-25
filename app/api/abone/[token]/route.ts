import { NextResponse } from "next/server";
import { bad } from "@/lib/guard";
import { sameOrigin } from "@/lib/http";
import { byToken, confirmSub, unsubscribe } from "@/lib/newsletter";

// E-postadaki bağlantıyla (giriş gerekmez): aboneliği onayla ya da abonelikten çık.
export async function POST(req: Request, ctx: { params: Promise<{ token: string }> }) {
  if (!sameOrigin(req)) return bad("Geçersiz istek.", 403);
  const { token } = await ctx.params;
  if (!(await byToken(token))) return bad("Bağlantı geçersiz.", 404);
  const b = await req.json().catch(() => ({}));
  if (b.action === "confirm") await confirmSub(token);
  else if (b.action === "unsub") await unsubscribe(token);
  else return bad("Geçersiz işlem.");
  return NextResponse.json({ ok: true, status: (await byToken(token))!.status });
}
