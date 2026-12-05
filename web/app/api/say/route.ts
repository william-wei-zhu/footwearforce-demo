import { createDailyBudget, createLimiter, trustedClientIp } from "@/lib/rate-limit";
import { streamSpeech, TTS_VOICE, validPass, withoutNoise } from "@/lib/speech";

// Reads one of the assistant's replies aloud. The words must come with the pass the agent route
// issued for them, so this cannot be used to speak arbitrary text. Streams raw PCM (24 kHz,
// 16-bit, mono). Voice is a bonus: on any failure the browser falls back to its own voice.

export const maxDuration = 30;

const perIp = createLimiter(12, 60_000);
const daily = createDailyBudget(Number(process.env.SPEECH_DAILY_CAP ?? 400));

export async function POST(request: Request) {
  if (Number(request.headers.get("content-length") ?? 0) > 6000) return new Response("Bad request", { status: 413 });
  let body: { text?: unknown; pass?: unknown };
  try {
    body = await request.json();
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  const { text, pass } = body ?? {};
  if (typeof text !== "string" || typeof pass !== "string" || !text || text.length > 4000 || pass.length > 100) return new Response("Bad request", { status: 400 });
  if (!validPass(text, pass)) return new Response("Forbidden", { status: 403 });
  if (!perIp.take(trustedClientIp(request.headers), Date.now())) return new Response("Slow down", { status: 429 });
  // Only now, right before the paid call, spend from the budget.
  if (!daily.spend(Date.now())) return new Response("Busy", { status: 429 });
  try {
    const stream = withoutNoise(await streamSpeech(text, "warmly", TTS_VOICE, request.signal));
    return new Response(stream, { headers: { "Content-Type": "audio/L16;rate=24000;channels=1", "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("say failed", e instanceof Error ? e.message : e);
    return new Response("Not available", { status: 502 });
  }
}
