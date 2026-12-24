import { NextResponse } from "next/server";
import { currentAdmin } from "@/lib/auth";
import { getPlan, savePlan, validatePlan, PLAN_IDS } from "@/lib/plans";
import type { PlanId } from "@/lib/config";

export const dynamic = "force-dynamic";

// Yönetici: bir paketin içeriğini günceller.
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  // Yönetim isteklerinde Origin başlığı zorunlu ve kendi sitemiz olmalı (CSRF'e karşı).
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  let okOrigin = false;
  try { okOrigin = !!origin && new URL(origin).host === host; } catch {}
  if (!okOrigin) return NextResponse.json({ message: "Geçersiz istek." }, { status: 403 });

  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ message: "Bu işlem için yönetici olarak giriş yapmalısın." }, { status: 403 });

  const { id } = await params;
  if (!PLAN_IDS.includes(id as PlanId)) return NextResponse.json({ message: "Paket bulunamadı." }, { status: 404 });

  const body = await req.json().catch(() => null);
  const v = validatePlan(body);
  if (!v.ok) return NextResponse.json({ message: v.message }, { status: 400 });

  await savePlan(id as PlanId, v.plan);
  return NextResponse.json({ ok: true, plan: await getPlan(id) });
}
