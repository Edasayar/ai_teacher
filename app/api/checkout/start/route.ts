import { randomUUID } from "node:crypto";
import { currentUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { getPlan } from "@/lib/plans";
import { back, baseUrl, clientIp, sameOrigin } from "@/lib/http";
import { initCheckout, iyzicoConfigured } from "@/lib/iyzico";

// Ödeme formundan gelir: fatura bilgilerini alır, iyzico ödeme sayfasını başlatır.
export async function POST(req: Request) {
  if (!sameOrigin(req)) return new Response("Geçersiz istek.", { status: 403 });
  const user = await currentUser();
  const f = await req.formData();
  const planId = String(f.get("plan") || "");
  if (!user) return back(req, "/giris", { next: `/odeme/${planId}` });
  const plan = await getPlan(planId);
  if (!plan || !plan.active) return back(req, "/paketler");

  const name = String(f.get("name") || "").trim(), surname = String(f.get("surname") || "").trim();
  const gsm = String(f.get("gsm") || "").replace(/[^\d+]/g, "");
  const city = String(f.get("city") || "").trim(), address = String(f.get("address") || "").trim();
  const tc = String(f.get("tc") || "").replace(/\D/g, "");
  const err = !name || !surname ? "Ad ve soyadını yaz." : gsm.length < 10 ? "Telefon numaranı yaz." : !city || address.length < 5 ? "Fatura adresini yaz."
    : tc && tc.length !== 11 ? "T.C. kimlik numarası 11 haneli olmalı." : !f.get("agree") ? "Mesafeli satış sözleşmesini onayla." : "";
  if (err) return back(req, `/odeme/${planId}`, { hata: err });

  const paymentId = randomUUID();
  const provider = iyzicoConfigured() ? "iyzico" : process.env.PAYMENT_DEMO === "1" ? "demo" : "";
  if (!provider) return back(req, `/odeme/${planId}`, { hata: "Ödeme altyapısı henüz ayarlanmadı (IYZICO_API_KEY)." });
  await q("INSERT INTO payments (id, user_id, plan, amount, provider, status) VALUES ($1, $2, $3, $4, $5, 'pending')",
    [paymentId, user.id, plan.id, plan.price, provider]);

  if (provider === "demo") return back(req, "/odeme/demo", { odeme: paymentId });

  const r = await initCheckout({
    conversationId: paymentId, basketId: paymentId, price: plan.price, itemName: `AI Öğretmen ${plan.name} (aylık)`,
    callbackUrl: `${baseUrl(req)}/api/checkout/callback?odeme=${paymentId}`,
    buyer: {
      id: user.id, name, surname, email: user.email,
      gsmNumber: gsm.startsWith("+") ? gsm : `+90${gsm.replace(/^0/, "")}`,
      identityNumber: tc || "11111111111", // iyzico dijital ürünlerde TCKN zorunlu değilse bu değer kabul ediliyor; mağaza ayarını iyzico ile teyit et
      address, city, ip: clientIp(req),
    },
  });
  if (r.status !== "success" || !r.paymentPageUrl || !r.token) {
    await q("UPDATE payments SET status = 'failed' WHERE id = $1", [paymentId]);
    console.error("iyzico initialize hatası:", r.errorCode, r.errorMessage);
    return back(req, `/odeme/${planId}`, { hata: `Ödeme başlatılamadı${r.errorMessage ? `: ${r.errorMessage}` : ""}.` });
  }
  await q("UPDATE payments SET token = $1 WHERE id = $2", [r.token, paymentId]);
  return Response.redirect(r.paymentPageUrl, 303);
}
