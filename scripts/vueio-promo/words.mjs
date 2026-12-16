/**
 * Checks the voiceover by ear, so to speak: Whisper (small.en, on the CPU) transcribes every line with word timings.
 * The timings place the story captions and the on-screen checkmarks on the spoken words.
 *
 *   node scripts/vueio-promo/words.mjs <voice dir> [model cache dir]
 *
 * Reads lines.json and the WAVs that voice.mjs wrote; writes words.json next to them.
 */
import fs from "fs";
import path from "path";
import { execFileSync } from "child_process";

const dir = process.argv[2];
const { env, pipeline } = await import("@huggingface/transformers");
env.cacheDir = process.argv[3] || path.join(dir, "models");
const asr = await pipeline("automatic-speech-recognition", "onnx-community/whisper-small.en_timestamped", { dtype: "fp32", device: "cpu" });
const lines = JSON.parse(fs.readFileSync(path.join(dir, "lines.json"), "utf8"));
for (const l of lines) {
  // 16 kHz mono float samples, as Whisper expects (ffmpeg does the resampling).
  const raw = execFileSync("ffmpeg", ["-v", "error", "-i", path.join(dir, `${l.id}.wav`), "-ac", "1", "-ar", "16000", "-f", "f32le", "-"]);
  const samples = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
  const r = await asr(samples, { return_timestamps: "word" });
  l.heard = r.text.trim();
  l.words = r.chunks.map((c) => ({ w: c.text.trim(), s: c.timestamp[0], e: c.timestamp[1] }));
  console.log(l.id, JSON.stringify(l.text), "→", JSON.stringify(l.heard));
}
fs.writeFileSync(path.join(dir, "words.json"), JSON.stringify(lines, null, 2));
