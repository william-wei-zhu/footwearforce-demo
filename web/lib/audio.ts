// Cleaning generated speech (Gemini TTS, 24 kHz 16-bit mono PCM). The model ends every clip with
// about half a second of silence followed by a loud buzz of about 160 ms, and sometimes begins with
// a click or a hiss before the first word. Both are cut here, and both ends are faded so nothing
// clicks. Pure functions, ported from the Product Case project where the noise was measured.

export const RATE = 24000;
const WIN = RATE / 100; // 10 ms

type Windows = { rms: Float64Array; zc: Uint16Array; peak: number };

function windows(s: Int16Array): Windows {
  const count = Math.floor(s.length / WIN);
  const rms = new Float64Array(count);
  const zc = new Uint16Array(count);
  let peak = 1;
  for (let w = 0; w < count; w++) {
    let sum = 0;
    let crossings = 0;
    let prev = s[w * WIN];
    for (let i = w * WIN; i < (w + 1) * WIN; i++) {
      const v = s[i];
      sum += v * v;
      if (v >= 0 !== prev >= 0) crossings++;
      prev = v;
    }
    rms[w] = Math.sqrt(sum / WIN);
    zc[w] = crossings;
    if (rms[w] > peak) peak = rms[w];
  }
  return { rms, zc, peak };
}

/** Runs of windows louder than `share` of the loudest one, as [first, last] window indexes. Gaps of up to `bridge` windows do not split a run. */
function runs(w: Windows, share: number, bridge: number): [number, number][] {
  const out: [number, number][] = [];
  let start = -1;
  let quiet = 0;
  for (let i = 0; i < w.rms.length; i++) {
    if (w.rms[i] >= w.peak * share) {
      if (start < 0) start = i;
      quiet = 0;
    } else if (start >= 0 && ++quiet > bridge) {
      out.push([start, i - quiet]);
      start = -1;
      quiet = 0;
    }
  }
  if (start >= 0) out.push([start, w.rms.length - 1 - quiet]);
  return out;
}

/**
 * A run that is noise and not a word. The buzz Gemini appends is short, comes after a real silence
 * (about half a second), is as loud as the speech itself, and is pure hiss (many zero crossings a
 * window, where a spoken vowel has few). All four must hold: a first version asked only for short,
 * apart and hissy, and cut the last word off a line ("decided", whose middle is a soft hiss after a
 * pause). A consonant is hissy but far quieter than the loudest part of the line.
 */
function isBurst(w: Windows, run: [number, number], gapWindows: number): boolean {
  const len = run[1] - run[0] + 1;
  if (len > 30 || gapWindows < 30) return false; // over 300 ms long, or closer than 300 ms to the speech
  // measured over the loud windows only: the buzz has a short gap inside it, which must not dilute it
  let crossings = 0;
  let level = 0;
  let loud = 0;
  for (let i = run[0]; i <= run[1]; i++) {
    if (w.rms[i] < w.peak * 0.12) continue;
    crossings += w.zc[i];
    level += w.rms[i];
    loud++;
  }
  return loud > 0 && crossings / loud >= 36 && level / loud >= w.peak * 0.4;
}

/** A click in the first hundredth of a second, with quiet straight after it: blank it. Returns true if it did. */
export function declick(samples: Int16Array): boolean {
  const w = windows(samples.subarray(0, Math.min(samples.length, RATE)));
  if (w.rms.length < 4) return false;
  const loud = (i: number) => w.rms[i] >= w.peak * 0.12;
  if (!loud(0) || loud(1) || loud(2)) return false;
  samples.fill(0, 0, WIN);
  return true;
}

/**
 * The end of a line only (for speech that is played as it arrives, where the start has already
 * gone out): the buzz after the last word and the silence before it are dropped, and the end faded.
 */
export function cleanTail(samples: Int16Array): Int16Array {
  const w = windows(samples);
  const speech = runs(w, 0.12, 12);
  while (speech.length > 1 && isBurst(w, speech[speech.length - 1], speech[speech.length - 1][0] - speech[speech.length - 2][1] - 1)) speech.pop();
  // only a buzz in what is left (the words ended earlier): nothing more to say
  if (speech.length === 1 && isBurst(w, speech[0], speech[0][0])) return new Int16Array(0);
  if (!speech.length) return new Int16Array(0);
  const out = samples.slice(0, Math.min(samples.length, (speech[speech.length - 1][1] + 1) * WIN + RATE * 0.15));
  fade(out, 0, 0.09);
  return out;
}

/**
 * The samples from just before the first word to just after the last, with the buzz at the end and
 * any click at the start removed, and both ends faded. Returns the input unchanged if no speech is found.
 */
export function cleanSpeech(samples: Int16Array): { samples: Int16Array; headMs: number; tailMs: number } {
  samples = samples.slice();
  declick(samples);
  const w = windows(samples);
  const speech = runs(w, 0.12, 12);
  while (speech.length > 1 && isBurst(w, speech[speech.length - 1], speech[speech.length - 1][0] - speech[speech.length - 2][1] - 1)) speech.pop();
  while (speech.length > 1 && isBurst(w, speech[0], speech[1][0] - speech[0][1] - 1)) speech.shift();
  // a lone tick of a window or two at the very start is a click, not a word
  while (speech.length > 1 && speech[0][1] - speech[0][0] < 2) speech.shift();
  if (!speech.length) return { samples, headMs: 0, tailMs: 0 };
  const from = Math.max(0, speech[0][0] * WIN - RATE * 0.04); // 40 ms of room before the first word
  const to = Math.min(samples.length, (speech[speech.length - 1][1] + 1) * WIN + RATE * 0.15); // 150 ms after the last
  const out = samples.slice(from, to);
  fade(out, 0.015, 0.09);
  return { samples: out, headMs: Math.round((from / RATE) * 1000), tailMs: Math.round(((samples.length - to) / RATE) * 1000) };
}

/** Fades the start and the end in place, over the given seconds. */
export function fade(s: Int16Array, inSeconds: number, outSeconds: number): void {
  const a = Math.min(s.length, Math.floor(RATE * inSeconds));
  const b = Math.min(s.length, Math.floor(RATE * outSeconds));
  for (let i = 0; i < a; i++) s[i] = Math.round(s[i] * (i / a));
  for (let i = 0; i < b; i++) s[s.length - 1 - i] = Math.round(s[s.length - 1 - i] * (i / b));
}

export const toInt16 = (bytes: Uint8Array): Int16Array => new Int16Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + (bytes.byteLength & ~1)));
export const toBytes = (s: Int16Array): Uint8Array => new Uint8Array(s.buffer, s.byteOffset, s.byteLength);
