// Records the guided tour's narration with Gemini text to speech, once, so the tour plays saved
// sound files and costs nothing per visitor. Each card is read in the same voice Puddles uses.
//
//   GEMINI_API_KEY=... node scripts/tour-audio.mjs           record the cards whose wording changed
//   GEMINI_API_KEY=... node scripts/tour-audio.mjs --all     record every card again
//   node scripts/tour-audio.mjs --check                      list which cards have a current recording
//
// The wording comes from web/content/copy.json (`tour.steps`). The files go to
// web/public/audio/tour/ and are listed in web/lib/tour-audio.json with the exact words they speak;
// the tour stays silent for a card whose words have changed since, so run this again and commit
// the result after editing the tour's wording. GEMINI_TTS_VOICE and GEMINI_TTS_MODEL override the
// voice and model, with the same defaults as the storefront.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { cleanSpeech, RATE, toBytes, toInt16 } from "../web/lib/audio.ts";
import { tourClips } from "../web/lib/tour.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "web/public/audio/tour");
const listPath = join(root, "web/lib/tour-audio.json");
const MODEL = process.env.GEMINI_TTS_MODEL ?? "gemini-3.8-flash-lite-tts";
const VOICE = process.env.GEMINI_TTS_VOICE ?? "Aoede";
const all = process.argv.includes("--all");
const check = process.argv.includes("--check");

const copy = JSON.parse(readFileSync(join(root, "web/content/copy.json"), "utf8"));
const clips = tourClips(copy.tour.steps);
const saved = existsSync(listPath) ? JSON.parse(readFileSync(listPath, "utf8")) : { clips: {} };
const current = (clip) => {
  const have = saved.clips[clip.id];
  return Boolean(have && have.text === clip.text && saved.voice === VOICE && existsSync(join(outDir, have.file)));
};

if (check) {
  for (const clip of clips) console.log(`${current(clip) ? "recorded" : "MISSING "}  ${clip.id}`);
  process.exit(clips.every(current) ? 0 : 1);
}

const key = process.env.GEMINI_API_KEY;
if (!key) {
  console.error("Set GEMINI_API_KEY to record the narration. Nothing was changed.");
  process.exit(1);
}

/** One card read aloud, as cleaned 24 kHz 16-bit mono samples. */
async function speak(text, tries = 8) {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ parts: [{ text: `[warmly] ${text}` }] }],
      generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } } } },
    }),
  });
  // The free tier allows only a few readings a minute: wait for the next minute and go on.
  if (res.status === 429 && tries > 1) {
    process.stdout.write("(rate limit, waiting) ");
    await new Promise((r) => setTimeout(r, 40_000));
    return speak(text, tries - 1);
  }
  if (!res.ok) throw new Error(`Gemini answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  const parts = data.candidates?.[0]?.content?.parts ?? [];
  const bytes = Buffer.concat(parts.filter((p) => p.inlineData?.data).map((p) => Buffer.from(p.inlineData.data, "base64")));
  if (bytes.length < RATE) throw new Error("Gemini returned no sound");
  return cleanSpeech(toInt16(new Uint8Array(bytes))).samples;
}

function wav(samples) {
  const body = Buffer.from(toBytes(samples));
  const head = Buffer.alloc(44);
  head.write("RIFF", 0);
  head.writeUInt32LE(36 + body.length, 4);
  head.write("WAVEfmt ", 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20); // PCM
  head.writeUInt16LE(1, 22); // mono
  head.writeUInt32LE(RATE, 24);
  head.writeUInt32LE(RATE * 2, 28);
  head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34);
  head.write("data", 36);
  head.writeUInt32LE(body.length, 40);
  return Buffer.concat([head, body]);
}

/** Saves the sound as a small AAC file where macOS's converter is present, and as a WAV file elsewhere. */
function save(name, samples) {
  const sound = wav(samples);
  try {
    const temp = join(tmpdir(), `${name}.wav`);
    writeFileSync(temp, sound);
    execFileSync("afconvert", ["-f", "m4af", "-d", "aac", "-b", "64000", temp, join(outDir, `${name}.m4a`)], { stdio: "ignore" });
    rmSync(temp);
    return `${name}.m4a`;
  } catch {
    writeFileSync(join(outDir, `${name}.wav`), sound);
    return `${name}.wav`;
  }
}

mkdirSync(outDir, { recursive: true });
const next = { voice: VOICE, model: MODEL, clips: {} };
let recorded = 0;
for (const clip of clips) {
  if (!all && current(clip)) {
    next.clips[clip.id] = saved.clips[clip.id];
    continue;
  }
  // The words are part of the file name, so a browser never plays an old recording for new words,
  // and a file left by a run that stopped part way is found again instead of being recorded twice.
  const name = `${clip.id}.${createHash("sha256").update(`${VOICE}:${clip.text}`).digest("hex").slice(0, 8)}`;
  const left = all ? undefined : [`${name}.m4a`, `${name}.wav`].find((file) => existsSync(join(outDir, file)));
  if (left) {
    next.clips[clip.id] = { file: left, text: clip.text };
    continue;
  }
  process.stdout.write(`Recording ${clip.id} ... `);
  const samples = await speak(clip.text);
  next.clips[clip.id] = { file: save(name, samples), text: clip.text, seconds: Math.round((samples.length / RATE) * 10) / 10 };
  recorded++;
  console.log(`${next.clips[clip.id].seconds} s`);
}

const keep = new Set(Object.values(next.clips).map((c) => c.file));
for (const file of readdirSync(outDir)) if (!keep.has(file) && /\.(m4a|wav)$/.test(file)) rmSync(join(outDir, file));
writeFileSync(listPath, `${JSON.stringify(next, null, 2)}\n`);
console.log(recorded ? `Recorded ${recorded} of ${clips.length} cards in the ${VOICE} voice. Commit web/public/audio/tour and web/lib/tour-audio.json.` : "Every card already has a current recording.");
