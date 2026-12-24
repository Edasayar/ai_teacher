import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// Sayfaya hangi hizmetlerin açık olduğunu söyler (anahtarları değil).
export function GET() {
  const tts = (process.env.TTS_PROVIDER || "").toLowerCase();
  return NextResponse.json({
    ai: Boolean(process.env.ANTHROPIC_API_KEY),
    tts:
      (tts === "azure" && Boolean(process.env.AZURE_SPEECH_KEY && process.env.AZURE_SPEECH_REGION)) ||
      (tts === "openai" && Boolean(process.env.OPENAI_API_KEY)) ||
      (tts === "elevenlabs" && Boolean(process.env.ELEVENLABS_API_KEY)),
  });
}
