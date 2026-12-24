import { q } from "@/lib/db";
import { grantPlan } from "@/lib/access";
import { back } from "@/lib/http";
import { retrieveCheckout } from "@/lib/iyzico";
import type { PlanId } from "@/lib/config";

// iyzico ödeme bitince buraya POST eder (form: token). Sonucu iyzico'dan sorgulayıp doğrularız;
// tarayıcıdan gelen bilgiye asla güvenmeyiz.
export async function POST(req: Request) {
  const url = new URL(req.url);
  const paymentId = url.searchParams.get("odeme") || "";
  const form = await req.formData().catch(() => null);
  const token = String(form?.get("token") || "");
  const { rows } = await q("SELECT * FROM payments WHERE id = $1", [paymentId]);
  const p = rows[0];
  if (!p || !token || p.token !== token) return back(req, "/odeme/sonuc", { durum: "hata" });
  if (p.status === "paid") return back(req, "/odeme/sonuc", { durum: "basarili", paket: p.plan });

  const r = await retrieveCheckout(token, paymentId);
  const ok = r.status === "success" && r.paymentStatus === "SUCCESS" && r.basketId === paymentId
    && Math.abs(Number(r.paidPrice) - Number(p.amount)) < 0.01;
  if (!ok) {
    await q("UPDATE payments SET status = 'failed' WHERE id = $1 AND status = 'pending'", [paymentId]);
    return back(req, "/odeme/sonuc", { durum: "basarisiz", mesaj: String(r.errorMessage || "") });
  }
  // Aynı ödemenin iki kez işlenmesini engelle
  const upd = await q("UPDATE payments SET status = 'paid', paid_at = NOW(), provider_payment_id = $1 WHERE id = $2 AND status = 'pending' RETURNING id",
    [String(r.paymentId || ""), paymentId]);
  if (upd.rows.length) await grantPlan(p.user_id, p.plan as PlanId, paymentId);
  return back(req, "/odeme/sonuc", { durum: "basarili", paket: p.plan });
}
