import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { limited } from "@/lib/ratelimit";
import { currentUser } from "@/lib/auth";
import { consume, getAccess, refund, type Purpose } from "@/lib/access";
import { checkTopic, getTopic, promptMatches } from "@/lib/units";
import { levelNote } from "@/lib/profile";
import { record } from "@/lib/history";

export const runtime = "nodejs";
export const maxDuration = 300;

// ANTHROPIC_API_KEY ortam değişkeninden okunur. Bağlantı koparsa iki kez yeniden dener.
const client = new Anthropic({ timeout: 4 * 60_000, maxRetries: 2 });

// Sayfadaki "modelTier" değerlerinin hangi modele gideceği (.env.local ile değiştirilebilir)
const MODELS: Record<string, string> = {
  quick: process.env.MODEL_QUICK || "claude-haiku-5-5",
  default: process.env.MODEL_DEFAULT || "claude-sonnet-5-5",
  complex: process.env.MODEL_COMPLEX || "claude-opus-5-5",
};
const MEDIA = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

type Msg = { role: "user" | "assistant"; content: string };

export async function POST(req: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ code: "not_granted", message: "ANTHROPIC_API_KEY tanımlı değil." }, { status: 500 });
  }
  if (limited(req, "sample", Number(process.env.RATE_LIMIT_PER_10MIN || 60), 10 * 60_000)) {
    return NextResponse.json({ code: "rate_limited", message: "Çok fazla istek." }, { status: 429 });
  }

  // Üyelik ve paket kontrolü: hak sunucuda düşülür, tarayıcıya güvenilmez.
  const user = await currentUser();
  if (!user) return NextResponse.json({ code: "login_required", message: "Devam etmek için giriş yap." }, { status: 401 });

  const body = await req.json().catch(() => null);
  // "prepare": yönetici hazır ders üretiyor (hak düşmez, yalnızca yönetici).
  const preparing = body?.purpose === "prepare";
  const purpose: Purpose = ["solve", "practice", "topic", "ask"].includes(body?.purpose) ? body.purpose : preparing ? "topic" : "solve";
  // Aynı sorunun düzeltme denemesi (retry) yeni bir soru sayılmaz
  const isRetry = body?.retry === true;
  const input: unknown = body?.input;
  const tier = typeof body?.modelTier === "string" && body.modelTier in MODELS ? body.modelTier : "default";
  const images: { media_type: string; data: string }[] = Array.isArray(body?.images) ? body.images : [];

  // Sayfa ya düz metin ya da [{role, content}] dizisi gönderir.
  let messages: Msg[];
  if (typeof input === "string") messages = [{ role: "user", content: input }];
  else if (Array.isArray(input) && input.every((m) => m && typeof m.content === "string" && (m.role === "user" || m.role === "assistant")))
    messages = input as Msg[];
  else return NextResponse.json({ code: "bad_request", message: "Geçersiz istek." }, { status: 400 });

  if (messages.length === 0 || messages[messages.length - 1].role !== "user" || JSON.stringify(messages).length > 400_000) {
    return NextResponse.json({ code: "bad_request", message: "Geçersiz istek." }, { status: 400 });
  }
  if (images.length > 4 || images.some((im) => !MEDIA.has(im?.media_type) || typeof im?.data !== "string" || im.data.length > 7_000_000)) {
    return NextResponse.json({ code: "bad_request", message: "Görsel okunamadı." }, { status: 400 });
  }

  // Görseller son kullanıcı mesajına eklenir.
  const params: Anthropic.MessageParam[] = messages.map((m, i) =>
    i === messages.length - 1 && images.length
      ? {
          role: "user",
          content: [
            ...images.map((im) => ({
              type: "image" as const,
              source: { type: "base64" as const, media_type: im.media_type as "image/jpeg", data: im.data },
            })),
            { type: "text" as const, text: m.content },
          ],
        }
      : { role: m.role, content: m.content },
  );

  if (preparing) {
    if (!user.isAdmin) return NextResponse.json({ code: "forbidden", message: "Ders hazırlamak için yönetici olmalısın." }, { status: 403 });
    const t = await getTopic(body?.topicId);
    if (!t || !promptMatches(t, messages[messages.length - 1].content)) return NextResponse.json({ code: "bad_request", message: "Konu bilgisi eşleşmedi." }, { status: 400 });
  }
  // Konu anlatımı: istenen konu öğrencinin paketinde açık bir üniteye ait olmalı.
  else if (purpose === "topic") {
    const a = await getAccess(user);
    const last = messages[messages.length - 1].content;
    const bad = a.caps.topics ? await checkTopic(a, body?.topicId, last) : "Konu anlatımı paketinde yok.";
    if (bad) return NextResponse.json({ code: "pro_required", message: bad }, { status: 402 });
  }

  let charged: Awaited<ReturnType<typeof consume>> | null = null;
  if (preparing) {
    // hak düşmez
  } else if (isRetry) {
    const chk = await consume(user, purpose, { photo: images.length > 0, retry: true });
    if (!chk.ok) return NextResponse.json({ code: chk.code, message: chk.message }, { status: 402 });
  } else {
    charged = await consume(user, purpose, { photo: images.length > 0 });
    if (!charged.ok) return NextResponse.json({ code: charged.code, message: charged.message }, { status: 402 });
  }

  try {
    // Hazır ders herkes için hazırlanır; diğer isteklerde öğrencinin sınıfı/hedefi kısa bir not olarak eklenir.
    const note = preparing ? null : await levelNote(user.id).catch(() => null);
    // Cevap akış halinde alınır: uzun düşünmede bağlantı sessiz kalıp ağ tarafından kesilmesin.
    const msg = await client.messages.stream({ model: MODELS[tier], max_tokens: 8000, messages: params, ...(note ? { system: note } : {}) }).finalMessage();
    const text = msg.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    // Geçmişe kaydet (soru, benzer soru, canlı konu anlatımı). Kayıt hatası cevabı engellemez.
    let historyId: string | undefined;
    if (!preparing && purpose !== "ask" && msg.stop_reason !== "max_tokens") {
      try {
        const t = purpose === "topic" ? await getTopic(body?.topicId) : null;
        historyId = await record(user.id, { kind: purpose, text, prompt: messages[messages.length - 1].content, image: images[0] || null,
          topic: t ? { unit: t.unit, title: t.topic, subject: t.subject } : null }, isRetry);
      } catch (e) { console.error("Geçmiş kaydedilemedi:", e); }
    }
    return NextResponse.json({ text, truncated: msg.stop_reason === "max_tokens", historyId,
      access: charged && charged.ok ? charged.access : undefined });
  } catch (e) {
    if (charged && charged.ok) await refund(user, purpose, charged.access.plan === "trial").catch(() => {});
    const status = e instanceof Anthropic.APIError ? e.status : 500;
    if (status === 429) return NextResponse.json({ code: "rate_limited", message: "Yapay zekâ servisi yoğun." }, { status: 429 });
    if (e instanceof Anthropic.APIConnectionError) {
      console.error("Anthropic bağlantı hatası:", (e as Error).message);
      return NextResponse.json({ code: "network", message: "Yapay zekâ servisine bağlanılamadı. İnternet bağlantını kontrol edip tekrar dene; hakkın düşmedi." }, { status: 503 });
    }
    if (status === 401) return NextResponse.json({ code: "error", message: "Yapay zekâ API anahtarı geçersiz (.env.local)." }, { status: 502 });
    if (status === 529 || status === 503) return NextResponse.json({ code: "rate_limited", message: "Yapay zekâ servisi şu an yoğun, biraz sonra tekrar dene; hakkın düşmedi." }, { status: 503 });
    console.error("Anthropic hatası:", e);
    return NextResponse.json({ code: "error", message: "Yapay zekâ isteği başarısız oldu." }, { status: 502 });
  }
}
