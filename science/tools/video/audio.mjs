// Speaks every module's script. Writes <out>/<id>.wav (48 kHz) and <out>/<id>.json (timings).
// Usage: KIT_DIR=... node tools/video/audio.mjs <course> <out> [m01 m02 ...]
import { writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { speak, RATE } from './narrate.mjs';

const [course, out, ...ids] = process.argv.slice(2), { modules } = await import(`../../content/${course}/index.js`);
mkdirSync(out, { recursive: true });
const LEAD = 0.9, GAP = 0.38, TAIL = 1.1; // seconds before, between and after sentences

for (const m of modules.filter(m => !ids.length || ids.includes(m.id))) {
  const scenes = [], cues = [], parts = [];
  let t = 0;
  const silence = s => { parts.push(new Float32Array(Math.round(s * RATE))); t += Math.round(s * RATE) / RATE; };
  for (const say of [m.hook, ...m.video, m.recap]) {
    const start = t;
    silence(LEAD);
    for (const s of say.split(/(?<=[.?!])\s+/)) {
      const a = await speak(s, { threads: Number(process.env.THREADS || 2) });
      cues.push({ start: t, end: t + a.length / RATE, text: s });
      parts.push(a); t += a.length / RATE;
      silence(GAP);
    }
    silence(TAIL - GAP);
    scenes.push({ start, end: t });
  }
  silence(0.6); scenes.at(-1).end = t;
  const raw = path.join(out, m.id + '.f32');
  writeFileSync(raw, Buffer.concat(parts.map(p => Buffer.from(p.buffer, p.byteOffset, p.byteLength))));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', RATE, '-ac', 1, '-i', raw, '-ar', 48000, path.join(out, m.id + '.wav')]);
  writeFileSync(path.join(out, m.id + '.json'), JSON.stringify({ id: m.id, duration: t, scenes, cues }));
  console.log(m.id, t.toFixed(1) + 's');
}
