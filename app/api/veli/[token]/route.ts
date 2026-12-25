import { NextResponse } from "next/server";
import { q } from "@/lib/db";
import { userByParentToken } from "@/lib/notify";
import { sameOrigin } from "@/lib/http";

// Veli haftalık e-postaları durdurur (gizli bağlantıyla; giriş gerekmez).
export async function POST(req: Request, ctx: { params: Promise<{ token: string }> }) {
  if (!sameOrigin(req)) return NextResponse.json({ message: "Geçersiz istek." }, { status: 403 });
  const u = await userByParentToken((await ctx.params).token);
  if (!u) return NextResponse.json({ message: "Bağlantı geçersiz." }, { status: 404 });
  await q("UPDATE users SET parent_weekly = FALSE WHERE id = $1", [u.id]);
  return NextResponse.json({ ok: true });
}
