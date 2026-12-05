"use client";

// Plays the assistant's spoken replies as they arrive from /api/say (PCM16, 24 kHz, mono).
// Browsers only allow sound after a tap or key press, so `unlock` is called when the shopper turns
// read-aloud on. Ported from the Product Case project.

let ctx: AudioContext | null = null;
let current: { stop: () => void } | null = null;

// Whether a reply is being spoken right now, so the mascot can move while it talks.
let speaking = false;
let quiet: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
function setSpeaking(value: boolean) {
  clearTimeout(quiet);
  if (speaking === value) return;
  speaking = value;
  for (const fn of listeners) fn();
}
export const subscribeSpeaking = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
export const isSpeaking = () => speaking;

/** Reads text in the browser's own voice. Used when the generated voice is not available. */
export function speakInBrowserVoice(text: string) {
  if (typeof speechSynthesis === "undefined") return;
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.onstart = () => setSpeaking(true);
  utterance.onend = () => setSpeaking(false);
  utterance.onerror = () => setSpeaking(false);
  speechSynthesis.speak(utterance);
}

/** Stops everything that is being read aloud, in either voice. */
export function stopAllSpeech() {
  stopSpeech();
  if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
  setSpeaking(false);
}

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
  setSpeaking(false);
}

/**
 * Plays a saved recording, such as a card of the guided tour. Anything already being said stops
 * first. Browsers refuse sound before the visitor's first tap or key press; then this stays silent.
 */
export function playClip(url: string) {
  stopSpeech();
  if (typeof Audio === "undefined") return;
  const audio = new Audio(url);
  const mine = {
    stop: () => {
      audio.pause();
      audio.removeAttribute("src");
    },
  };
  const over = () => {
    if (current !== mine) return;
    current = null;
    setSpeaking(false);
  };
  audio.onplaying = () => current === mine && setSpeaking(true);
  audio.onended = over;
  audio.onerror = over;
  current = mine;
  audio.play().catch(over);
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
      setSpeaking(true);
    }
    // The sound is queued ahead of time, so speaking ends when the last piece has played.
    if (!stopped && sources.length > 0) {
      clearTimeout(quiet);
      quiet = setTimeout(() => current === null && setSpeaking(false), Math.max(0, (head - audio.currentTime) * 1000));
    }
    return sources.length > 0 || stopped;
  } catch {
    return stopped;
  } finally {
    if (current === mine) current = null;
  }
}
