"use client";

// Plays the assistant's spoken replies as they arrive from /api/say (PCM16, 24 kHz, mono).
// Browsers only allow sound after a tap or key press, so `unlock` is called when the shopper turns
// read-aloud on. Ported from the Product Case project.

let ctx: AudioContext | null = null;
let current: { stop: () => void } | null = null;

export function unlock() {
  if (typeof window === "undefined") return;
  if (!ctx) {
    try {
      ctx = new AudioContext({ sampleRate: 24000 });
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state !== "running") void ctx.resume().catch(() => undefined);
}

export function stopSpeech() {
  current?.stop();
  current = null;
}

/** Speaks a reply. A newer one cuts this one off. Resolves true if any sound was played. */
export async function speakReply(text: string, pass: string): Promise<boolean> {
  stopSpeech();
  if (!ctx) return false;
  const audio = ctx;
  const ac = new AbortController();
  const sources: AudioBufferSourceNode[] = [];
  let stopped = false;
  const mine = {
    stop: () => {
      stopped = true;
      ac.abort();
      for (const s of sources) {
        try {
          s.stop();
        } catch {
          /* already ended */
        }
      }
    },
  };
  current = mine;
  try {
    const res = await fetch("/api/say", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, pass }), signal: ac.signal });
    if (!res.ok || !res.body) return false;
    const reader = res.body.getReader();
    let carry: Uint8Array | null = null;
    let head = audio.currentTime + 0.05;
    for (;;) {
      const { value, done } = await reader.read();
      if (done || stopped) break;
      let bytes = value;
      if (carry) {
        const merged = new Uint8Array(carry.length + bytes.length);
        merged.set(carry);
        merged.set(bytes, carry.length);
        bytes = merged;
        carry = null;
      }
      if (bytes.length % 2) {
        carry = bytes.slice(bytes.length - 1);
        bytes = bytes.slice(0, bytes.length - 1);
      }
      if (!bytes.length) continue;
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      const buf = audio.createBuffer(1, bytes.length / 2, 24000);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = view.getInt16(i * 2, true) / 32768;
      const src = audio.createBufferSource();
      src.buffer = buf;
      src.connect(audio.destination);
      head = Math.max(head, audio.currentTime + 0.02);
      src.start(head);
      head += buf.duration;
      sources.push(src);
    }
    return sources.length > 0 || stopped;
  } catch {
    return stopped;
  } finally {
    if (current === mine) current = null;
  }
}
