import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { sameOrigin } from "@/lib/http";
import { deleteHistory, getHistory } from "@/lib/history";

export const dynamic = "force-dynamic";

// Tahtada yeniden izleme: yapay zekâ çağrısı yok, hak düşmez. Yalnızca kaydın sahibi açabilir.
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const u = await currentUser();
  if (!u) return NextResponse.json({ message: "Giriş yapmalısın." }, { status: 401 });
  const h = await getHistory(u.id, (await ctx.params).id);
  if (!h || !h.ok) return NextResponse.json({ message: "Bu kayıt bulunamadı." }, { status: 404 });
  return NextResponse.json({ id: h.id, kind: h.kind, content: h.content, question: h.question, subject: h.subject, topic: h.topic, unit: h.unit,
    image: h.image, imageType: h.image_type });
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return NextResponse.json({ message: "Geçersiz istek." }, { status: 403 });
  const u = await currentUser();
  if (!u) return NextResponse.json({ message: "Giriş yapmalısın." }, { status: 401 });
  await deleteHistory(u.id, (await ctx.params).id);
  return NextResponse.json({ ok: true });
}
