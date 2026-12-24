import { limited } from "@/lib/ratelimit";

export const runtime = "nodejs";

// Sayfadaki ses seçenekleri (Yumuşak, Sıcak, Hafif, Net) → sağlayıcının sesleri.
// .env.local içinde TTS_VOICES='{"rounded":"...","buttery":"..."}' ile değiştirilebilir.
const DEFAULT_VOICES: Record<string, Record<string, string>> = {
  azure: { rounded: "tr-TR-EmelNeural", buttery: "tr-TR-AhmetNeural", airy: "tr-TR-EmelNeural", glassy: "tr-TR-AhmetNeural" },
  openai: { rounded: "nova", buttery: "onyx", airy: "shimmer", glassy: "alloy" },
  // ElevenLabs ses kimlikleri (voice_id). Varsayılan: "Furkan" (sakin, doğal Türkçe anlatıcı).
  // Kendi seçtiğin sesleri TTS_VOICES ile bağla: ElevenLabs → Voices → sesi "My Voices"a ekle → ID'yi kopyala.
  elevenlabs: { rounded: "Dzgub2SzfGvifooR4JMV", buttery: "Dzgub2SzfGvifooR4JMV", airy: "Dzgub2SzfGvifooR4JMV", glassy: "Dzgub2SzfGvifooR4JMV" },
};

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

export async function POST(req: Request) {
  const provider = (process.env.TTS_PROVIDER || "").toLowerCase();
  if (limited(req, "tts", Number(process.env.TTS_RATE_LIMIT_PER_10MIN || 400), 10 * 60_000)) {
    return new Response("Çok fazla istek.", { status: 429 });
  }
  const body = await req.json().catch(() => null);
  const text = typeof body?.text === "string" ? body.text.trim().slice(0, 2000) : "";
  const choice = typeof body?.voice === "string" ? body.voice : "rounded";
  const rate = Math.min(1.5, Math.max(0.7, Number(body?.rate) || 1));
  if (!text) return new Response("Metin gerekli.", { status: 400 });

  let voices = DEFAULT_VOICES[provider] || {};
  try { if (process.env.TTS_VOICES) voices = { ...voices, ...JSON.parse(process.env.TTS_VOICES) }; } catch {}
  const voice = voices[choice] || Object.values(voices)[0];

  let res: Response;
  if (provider === "azure" && process.env.AZURE_SPEECH_KEY && process.env.AZURE_SPEECH_REGION) {
    const pct = Math.round((rate - 1) * 100);
    const ssml =
      `<speak version='1.0' xml:lang='tr-TR'><voice name='${esc(voice)}'>` +
      `<prosody rate='${pct >= 0 ? "+" : ""}${pct}%'>${esc(text)}</prosody></voice></speak>`;
    res = await fetch(`https://${process.env.AZURE_SPEECH_REGION}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": process.env.AZURE_SPEECH_KEY,
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
        "User-Agent": "ai-ogretmen",
      },
      body: ssml,
    });
  } else if (provider === "openai" && process.env.OPENAI_API_KEY) {
    res = await fetch(`${process.env.OPENAI_BASE_URL || "https://api.openai.com/v1"}/audio/speech`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.OPENAI_TTS_MODEL || "gpt-4o-mini-tts",
        voice,
        input: text,
        speed: rate,
        response_format: "mp3",
        instructions: "Türkçe konuş. Sıcak, sabırlı ve anlaşılır bir özel ders öğretmeni gibi.",
      }),
    });
  } else if (provider === "elevenlabs" && process.env.ELEVENLABS_API_KEY) {
    const base = process.env.ELEVENLABS_BASE_URL || "https://api.elevenlabs.io";
    res = await fetch(`${base}/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`, {
      method: "POST",
      headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY, "Content-Type": "application/json", Accept: "audio/mpeg" },
      body: JSON.stringify({
        text,
        model_id: process.env.ELEVENLABS_MODEL || "eleven_multilingual_v2",
        language_code: "tr",
        voice_settings: { stability: 0.5, similarity_boost: 0.75, speed: Math.min(1.2, Math.max(0.7, rate)) },
      }),
    });
  } else {
    return new Response("Ses sağlayıcısı ayarlı değil.", { status: 501 });
  }

  if (!res.ok) {
    console.error("TTS hatası:", res.status, await res.text().catch(() => ""));
    return new Response("Ses üretilemedi.", { status: 502 });
  }
  return new Response(await res.arrayBuffer(), {
    headers: { "Content-Type": "audio/mpeg", "Cache-Control": "private, max-age=86400" },
  });
}
