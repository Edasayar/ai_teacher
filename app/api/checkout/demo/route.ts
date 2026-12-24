import { currentUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { grantPlan } from "@/lib/access";
import { back, sameOrigin } from "@/lib/http";
import type { PlanId } from "@/lib/config";

// Yalnızca PAYMENT_DEMO=1 iken: gerçek tahsilat olmadan ödemeyi onaylar (yerel test için).
export async function POST(req: Request) {
  if (process.env.PAYMENT_DEMO !== "1" || !sameOrigin(req)) return new Response("Kapalı.", { status: 404 });
  const user = await currentUser();
  const f = await req.formData();
  const id = String(f.get("odeme") || "");
  const { rows } = await q("SELECT * FROM payments WHERE id = $1 AND provider = 'demo'", [id]);
  const p = rows[0];
  if (!user || !p || p.user_id !== user.id) return back(req, "/odeme/sonuc", { durum: "hata" });
  const upd = await q("UPDATE payments SET status = 'paid', paid_at = NOW() WHERE id = $1 AND status = 'pending' RETURNING id", [id]);
  if (upd.rows.length) await grantPlan(user.id, p.plan as PlanId, id);
  return back(req, "/odeme/sonuc", { durum: "basarili", paket: p.plan });
}
