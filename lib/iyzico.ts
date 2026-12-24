// iyzico Checkout Form (ödeme sayfası) entegrasyonu — HMACSHA256 (IYZWSv2) imzalı istekler.
// Belgeler: docs.iyzico.com → Checkout Form, Authentication (HMACSHA256)
import { createHmac, randomBytes } from "node:crypto";

const BASE = () => (process.env.IYZICO_BASE_URL || "https://sandbox-api.iyzipay.com").replace(/\/$/, "");

export const iyzicoConfigured = () => Boolean(process.env.IYZICO_API_KEY && process.env.IYZICO_SECRET_KEY);

async function call(path: string, body: unknown) {
  const apiKey = process.env.IYZICO_API_KEY!, secret = process.env.IYZICO_SECRET_KEY!;
  const json = JSON.stringify(body);
  const rnd = Date.now() + randomBytes(6).toString("hex");
  const signature = createHmac("sha256", secret).update(rnd + path + json).digest("hex");
  const auth = Buffer.from(`apiKey:${apiKey}&randomKey:${rnd}&signature:${signature}`).toString("base64");
  const res = await fetch(BASE() + path, {
    method: "POST",
    headers: { Authorization: `IYZWSv2 ${auth}`, "x-iyzi-rnd": rnd, "Content-Type": "application/json", Accept: "application/json" },
    body: json,
  });
  const data = await res.json().catch(() => ({}));
  return data as Record<string, any>;
}

export type Buyer = {
  id: string; name: string; surname: string; email: string; gsmNumber: string; identityNumber: string;
  address: string; city: string; ip: string;
};

export async function initCheckout(o: { conversationId: string; basketId: string; price: number; itemName: string; callbackUrl: string; buyer: Buyer }) {
  const price = o.price.toFixed(2);
  const addr = { contactName: `${o.buyer.name} ${o.buyer.surname}`, city: o.buyer.city, country: "Turkey", address: o.buyer.address };
  return call("/payment/iyzipos/checkoutform/initialize/auth/ecom", {
    locale: "tr",
    conversationId: o.conversationId,
    price, paidPrice: price, currency: "TRY",
    basketId: o.basketId,
    paymentGroup: "SUBSCRIPTION",
    callbackUrl: o.callbackUrl,
    enabledInstallments: [1],
    buyer: {
      id: o.buyer.id, name: o.buyer.name, surname: o.buyer.surname, email: o.buyer.email,
      gsmNumber: o.buyer.gsmNumber, identityNumber: o.buyer.identityNumber,
      registrationAddress: o.buyer.address, city: o.buyer.city, country: "Turkey", ip: o.buyer.ip,
    },
    billingAddress: addr,
    shippingAddress: addr,
    basketItems: [{ id: o.basketId, name: o.itemName, category1: "Eğitim", itemType: "VIRTUAL", price }],
  });
}

export async function retrieveCheckout(token: string, conversationId: string) {
  return call("/payment/iyzipos/checkoutform/auth/ecom/detail", { locale: "tr", conversationId, token });
}
