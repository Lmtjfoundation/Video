// Offline narration with the Kokoro-82M voice model (Apache-2.0).
// KIT_DIR is a folder outside the repo; see tools/video/README.md for how to make it.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const KIT = process.env.KIT_DIR;
const RATE = 24000;
let session, vocab, phonemize, ort;
const voices = {};

async function load(threads) {
  if (session) return;
  if (!KIT) throw new Error('Set KIT_DIR. See tools/video/README.md');
  const req = createRequire(path.join(KIT, 'package.json'));
  ort = req('onnxruntime-node');
  ({ phonemize } = req('phonemizer'));
  vocab = JSON.parse(readFileSync(path.join(KIT, 'vocab.json'), 'utf8'));
  session = await ort.InferenceSession.create(path.join(KIT, 'model_quantized.onnx'), { intraOpNumThreads: threads });
}

const say = [[/°C/g, ' degrees Celsius'], [/°F/g, ' degrees Fahrenheit'], [/%/g, ' percent'], [/(\d),(\d{3})/g, '$1$2'], [/–|—/g, ', ']];

async function phonemes(text) {
  for (const [a, b] of say) text = text.replace(a, b);
  let out = '';
  for (const part of text.split(/([,.!?;:]+\s*)/)) {
    if (!part) continue;
    if (/^[,.!?;:]/.test(part)) out += part[0] + ' ';
    else out += (await phonemize(part.trim(), 'en-us')).join(' ');
  }
  return out.replace(/ʲ/g, 'j').replace(/r/g, 'ɹ').replace(/x/g, 'k').replace(/ɬ/g, 'l')
    .replace(/(?<=nˈaɪn)ti(?!ː)/g, 'di').trim();
}

/** Speak one sentence. Returns 24 kHz mono samples with the silent ends trimmed. */
export async function speak(text, { voice = 'af_heart', speed = 0.95, threads = 4 } = {}) {
  await load(threads);
  const ph = await phonemes(text);
  const ids = [0, ...[...ph].map(c => vocab[c]).filter(v => v !== undefined), 0].slice(0, 512);
  voices[voice] ??= new Float32Array(new Uint8Array(readFileSync(path.join(KIT, 'node_modules/kokoro-js/voices', voice + '.bin'))).buffer);
  const at = 256 * Math.min(ids.length - 2, 509);
  const out = await session.run({
    input_ids: new ort.Tensor('int64', BigInt64Array.from(ids.map(BigInt)), [1, ids.length]),
    style: new ort.Tensor('float32', voices[voice].slice(at, at + 256), [1, 256]),
    speed: new ort.Tensor('float32', [speed], [1]),
  });
  const a = Object.values(out)[0].data;
  let s = 0, e = a.length - 1;
  while (s < e && Math.abs(a[s]) < 0.01) s++;
  while (e > s && Math.abs(a[e]) < 0.01) e--;
  return a.slice(Math.max(0, s - RATE * 0.03 | 0), Math.min(a.length, e + RATE * 0.08 | 0));
}
export { RATE };
