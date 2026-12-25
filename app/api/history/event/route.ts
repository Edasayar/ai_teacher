import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { sameOrigin } from "@/lib/http";
import { limited } from "@/lib/ratelimit";
import { logEvent, normSubject } from "@/lib/history";
import { logComplete, lessonInfo } from "@/lib/study";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ message: "Geçersiz istek." }, { status: 403 });
  const u = await currentUser();
  if (!u) return NextResponse.json({ message: "Giriş yapmalısın." }, { status: 401 });
  if (limited(req, "ev:" + u.id, 300, 60 * 60_000)) return NextResponse.json({ message: "Çok fazla istek." }, { status: 429 });
  const b = await req.json().catch(() => null);
  const hid = typeof b?.hid === "string" ? b.hid.slice(0, 64) : null;
  // Ders sonuna kadar izlendi: bugünkü ders hedefine sayılır, güncel durum döner.
  if (b?.type === "complete") {
    const ok = await logComplete(u.id, { hid, topicId: b?.topicId == null ? null : Number(b.topicId) });
    return NextResponse.json({ ok, lesson: await lessonInfo(u.id) });
  }
  const type = b?.type === "ask" ? "ask" : b?.type === "quiz" ? "quiz" : null;
  if (!type) return NextResponse.json({ message: "Geçersiz olay." }, { status: 400 });
  await logEvent(u.id, { hid, type, right: b?.right === true,
    kind: typeof b?.kind === "string" ? b.kind : "check",
    subject: b?.subject ? normSubject(b.subject) : null, topic: typeof b?.topic === "string" ? b.topic.slice(0, 120) : null });
  return NextResponse.json({ ok: true });
}
