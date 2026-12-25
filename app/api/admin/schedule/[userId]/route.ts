import { NextResponse } from "next/server";
import { currentAdmin } from "@/lib/auth";
import { q } from "@/lib/db";
import { saveByAdmin, validateSlots, getSchedule } from "@/lib/schedule";

export const dynamic = "force-dynamic";

// Yönetici: bir öğrencinin programını düzenler ve/veya kilitler.
export async function PUT(req: Request, { params }: { params: Promise<{ userId: string }> }) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  let ok = false; try { ok = !!origin && new URL(origin).host === host; } catch {}
  if (!ok) return NextResponse.json({ message: "Geçersiz istek." }, { status: 403 });
  if (!(await currentAdmin())) return NextResponse.json({ message: "Yönetici olarak giriş yapmalısın." }, { status: 403 });
  const { userId } = await params;
  const { rows } = await q("SELECT 1 FROM users WHERE id = $1", [userId]);
  if (!rows.length) return NextResponse.json({ message: "Öğrenci bulunamadı." }, { status: 404 });
  const body = await req.json().catch(() => null);
  let slots = null;
  if (body?.slots !== undefined && body.slots !== null) {
    const v = validateSlots(body.slots, 7);
    if (!v.ok) return NextResponse.json({ message: v.message }, { status: 400 });
    slots = v.slots;
  }
  await saveByAdmin(userId, slots, body?.locked === true);
  return NextResponse.json({ ok: true, schedule: await getSchedule(userId) });
}
