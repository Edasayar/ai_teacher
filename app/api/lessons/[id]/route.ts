import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { bump, getAccess } from "@/lib/access";
import { getLesson, getTopic, topicDenied } from "@/lib/units";
import { limited } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

// Öğrenci: yayındaki hazır dersi verir. Yapay zekâ çalışmadığı için haktan düşmez.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ code: "login_required", message: "Devam etmek için giriş yap." }, { status: 401 });
  if (limited(req, "lesson", 120, 10 * 60_000)) return NextResponse.json({ code: "rate_limited", message: "Çok fazla istek." }, { status: 429 });
  const { id } = await params;
  const denied = await topicDenied(await getAccess(user), id);
  if (denied) return NextResponse.json({ code: "pro_required", message: denied }, { status: 402 });
  const l = await getLesson(Number(id));
  if (!l?.published) return NextResponse.json({ code: "not_ready", message: "Bu konunun hazır dersi yok." }, { status: 404 });
  const t = (await getTopic(id))!;
  await bump(user.id, "lesson").catch(() => {});   // hak düşmez; yalnızca o gün ders yapıldığını kaydeder
  return NextResponse.json({ topic: { id: t.id, title: t.topic, unit: t.unit, exam: t.exam, subject: t.subject }, content: l.published });
}
