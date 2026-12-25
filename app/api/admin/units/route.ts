import { NextResponse } from "next/server";
import { currentAdmin } from "@/lib/auth";
import { getUnits, saveUnits, validateUnits } from "@/lib/units";

export const dynamic = "force-dynamic";

// Yönetici: konu anlatımı kataloğunun tamamını kaydeder (ekleme, düzenleme, sıralama, silme tek seferde).
export async function PUT(req: Request) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  let okOrigin = false;
  try { okOrigin = !!origin && new URL(origin).host === host; } catch {}
  if (!okOrigin) return NextResponse.json({ message: "Geçersiz istek." }, { status: 403 });

  if (!(await currentAdmin())) return NextResponse.json({ message: "Bu işlem için yönetici olarak giriş yapmalısın." }, { status: 403 });

  const body = await req.json().catch(() => null);
  const v = validateUnits(body?.units);
  if (!v.ok) return NextResponse.json({ message: v.message }, { status: 400 });

  await saveUnits(v.units);
  return NextResponse.json({ ok: true, units: await getUnits() });
}
