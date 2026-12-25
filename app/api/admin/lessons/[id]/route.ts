import { NextResponse } from "next/server";
import { currentAdmin } from "@/lib/auth";
import { getLesson, getTopic, updateLesson, validContent } from "@/lib/units";

export const dynamic = "force-dynamic";

const sameHost = (req: Request) => {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  try { return !!origin && new URL(origin).host === host; } catch { return false; }
};

// Yönetici: bir konunun hazır dersini (not, taslak, yayındaki) getirir.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await currentAdmin())) return NextResponse.json({ message: "Yönetici olarak giriş yapmalısın." }, { status: 403 });
  const { id } = await params;
  const t = await getTopic(id);
  if (!t) return NextResponse.json({ message: "Konu bulunamadı." }, { status: 404 });
  const l = await getLesson(t.id);
  return NextResponse.json({ topic: t, lesson: l || { notes: "", draft: null, published: null, updatedAt: null, publishedAt: null } });
}

// Yönetici: not ve taslağı kaydeder, yayınlar, yayından kaldırır ya da taslağı siler.
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!sameHost(req)) return NextResponse.json({ message: "Geçersiz istek." }, { status: 403 });
  if (!(await currentAdmin())) return NextResponse.json({ message: "Yönetici olarak giriş yapmalısın." }, { status: 403 });
  const { id } = await params;
  const t = await getTopic(id);
  if (!t) return NextResponse.json({ message: "Konu bulunamadı." }, { status: 404 });
  const body = await req.json().catch(() => null);
  const action = String(body?.action || "save");
  if (!["save", "publish", "unpublish", "discard"].includes(action)) return NextResponse.json({ message: "Geçersiz işlem." }, { status: 400 });
  let notes: string | undefined;
  if (body?.notes !== undefined) {
    notes = String(body.notes ?? "");
    if (notes.length > 20_000) return NextResponse.json({ message: "Ders notu en fazla 20.000 karakter olabilir." }, { status: 400 });
  }
  let draft = undefined;
  if (body?.draft !== undefined) {
    if (body.draft !== null && !validContent(body.draft)) return NextResponse.json({ message: "Ders içeriği geçersiz." }, { status: 400 });
    draft = body.draft;
  }
  const before = await getLesson(t.id);
  if (action === "publish" && !draft && !before?.draft) return NextResponse.json({ message: "Yayınlanacak taslak yok." }, { status: 400 });
  return NextResponse.json({ ok: true, lesson: await updateLesson(t.id, action, notes, draft) });
}
