import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cleanTail, declick, fade, RATE, toBytes, toInt16 } from "@/lib/audio";

// The assistant's voice: Gemini text to speech, server only. Salesforce writes the answer; this
// only reads it aloud. Ported from the Product Case project.

const BASE = "https://generativelanguage.googleapis.com/v1beta/models";
export const TTS_MODEL = process.env.GEMINI_TTS_MODEL ?? "gemini-3.8-flash-lite-tts";
export const TTS_VOICE = process.env.GEMINI_TTS_VOICE ?? "Aoede";

export const speechReady = () => Boolean(process.env.GEMINI_API_KEY && signingKey());

// A reply can be spoken only with the pass the agent route issued for those exact words, so the
// voice route cannot be used to speak arbitrary text. The key is derived from a secret the server
// already holds; it is never sent anywhere.
function signingKey(): Buffer | null {
  const secret = process.env.SF_CLIENT_SECRET;
  return secret ? createHmac("sha256", secret).update("footwearforce speech pass").digest() : null;
}

export function speechPass(text: string): string | null {
  const key = signingKey();
  if (!key || !process.env.GEMINI_API_KEY) return null;
  return createHmac("sha256", key).update(text).digest("base64url");
}

export function validPass(text: string, pass: string): boolean {
  const expected = speechPass(text);
  if (!expected) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(pass);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Streams raw 24 kHz 16-bit mono PCM from Gemini TTS. Direction goes in a short [bracket tag]:
 * longer direction gets read aloud.
 */
export async function streamSpeech(text: string, tag: string, voice: string, signal?: AbortSignal): Promise<ReadableStream<Uint8Array>> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY missing");
  const res = await fetch(`${BASE}/${TTS_MODEL}:streamGenerateContent?alt=sse`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ parts: [{ text: `[${tag}] ${text}` }] }],
      generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } },
    }),
    signal,
  });
  if (!res.ok || !res.body) throw new Error(`tts ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buf = "";
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      for (;;) {
        const nl = buf.indexOf("\n");
        if (nl >= 0) {
          const line = buf.slice(0, nl).trim();
          buf = buf.slice(nl + 1);
          if (!line.startsWith("data:")) continue;
          let chunks: Uint8Array[] = [];
          try {
            const d = JSON.parse(line.slice(5));
            const parts = d.candidates?.[0]?.content?.parts ?? [];
            chunks = parts.flatMap((p: { inlineData?: { data?: string } }) => (p.inlineData?.data ? [Uint8Array.from(Buffer.from(p.inlineData.data, "base64"))] : []));
          } catch {
            /* partial or keepalive line */
          }
          if (chunks.length) {
            for (const c of chunks) controller.enqueue(c);
            return;
          }
          continue;
        }
        const { value, done } = await reader.read();
        if (done) {
          controller.close();
          return;
        }
        buf += value;
      }
    },
    cancel() {
      reader.cancel().catch(() => {});
    },
  });
}

/**
 * Live speech with the noise cut off. Sound is passed on as it arrives, except the last 0.9
 * seconds, which are held back so the end can be cleaned once the line is complete. Speech arrives
 * faster than it is played, so nothing is delayed.
 */
export function withoutNoise(src: ReadableStream<Uint8Array>): ReadableStream<Uint8Array> {
  const HOLD = Math.floor(RATE * 0.9) * 2; // bytes
  const reader = src.getReader();
  let held = new Uint8Array(0);
  let first = true;
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) {
          const tail = cleanTail(toInt16(held));
          if (first) declick(tail);
          if (tail.length) controller.enqueue(toBytes(tail));
          controller.close();
          return;
        }
        const merged = new Uint8Array(held.length + value.length);
        merged.set(held);
        merged.set(value, held.length);
        const send = (merged.length - HOLD) & ~1;
        if (send <= 0) {
          held = merged;
          continue;
        }
        const out = toInt16(merged.subarray(0, send));
        held = merged.slice(send);
        if (first) {
          first = false;
          declick(out);
          fade(out, 0.015, 0);
        }
        controller.enqueue(toBytes(out));
        return;
      }
    },
    cancel() {
      reader.cancel().catch(() => {});
    },
  });
}
