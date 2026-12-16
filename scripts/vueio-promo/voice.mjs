/**
 * The ad's voiceover, spoken by Vueio's free voices (Kokoro-82M through kokoro-js, the engine in src/lib/free-voice.ts):
 * Heart is the announcer and Fable narrates the story scene. Runs on the CPU, costs nothing.
 *
 *   node scripts/vueio-promo/voice.mjs <out dir> [model cache dir]
 *
 * Writes one 24 kHz WAV per line (a1.wav, n1.wav, ...) and lines.json with each line's text, phonemes and length.
 */
import fs from "fs";
import path from "path";
import { LINES, SAY } from "./lines.mjs";

const out = process.argv[2];
if (!out) throw new Error("usage: node scripts/vueio-promo/voice.mjs <out dir> [model cache dir]");
fs.mkdirSync(out, { recursive: true });
const { env } = await import("@huggingface/transformers");
env.cacheDir = process.argv[3] || path.join(out, "models");
const { KokoroTTS, TextSplitterStream } = await import("kokoro-js");
// Full precision: the same model and voices as the app's free voice, without the 8-bit rounding.
const tts = await KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", { dtype: "fp32", device: "cpu" });

/** The phonemes kokoro-js would speak, sentence by sentence (a closed stream, so the last sentence is flushed too). */
async function phonemes(text, voice) {
  const s = new TextSplitterStream();
  s.push(text);
  s.close();
  const parts = [];
  for await (const c of tts.stream(s, { voice })) parts.push(c.phonemes);
  return parts.join(" ");
}

const report = [];
for (const l of LINES) {
  let ph = await phonemes(l.text, l.voice);
  for (const [heard, say] of SAY) ph = ph.replaceAll(heard, say);
  const { input_ids } = tts.tokenizer(ph, { truncation: true });
  const audio = await tts.generate_from_ids(input_ids, { voice: l.voice, speed: l.speed });
  const file = path.join(out, `${l.id}.wav`);
  await audio.save(file);
  const sec = audio.audio.length / audio.sampling_rate;
  report.push({ ...l, phonemes: ph, sec: Math.round(sec * 1000) / 1000 });
  console.log(l.id, l.voice, sec.toFixed(2) + "s", ph);
}
fs.writeFileSync(path.join(out, "lines.json"), JSON.stringify(report, null, 2));
