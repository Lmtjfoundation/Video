// node tools/video/render.mjs <course> <audioDir> [ids]  → public/media/<course>/<id>.mp4, .vtt, .jpg (poster) and <id>-1..5.jpg (reading pictures)
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { bed } from './music.mjs';
import { open } from './browser.mjs';

const FPS = 24, [course, audio, ids] = process.argv.slice(2);
const out = new URL(`../../public/media/${course}/`, import.meta.url).pathname, { modules } = await import(`../../content/${course}/index.js`);
// Reading pictures come from near the end of a scene, except where the caption describes an earlier moment.
const MOMENT = { grade4: { 'm03-1': 0.2, 'm03-5': 0.6, 'm04-3': 0.66, 'm04-5': 0.79, 'm05-5': 0.5, 'm06-4': 0.55 }, grade5: { 'm07-3': 0.68, 'm08-3': 0.35, 'm09-4': 0.68 } }[course] ?? {};
// The five reading pictures come from scenes 1 to 5, except where another scene fits the reading better.
const SCENES = { grade3: { m01: [1, 2, 3, 4, 6], m04: [1, 2, 3, 5, 6], m05: [1, 3, 4, 5, 6], m06: [1, 2, 3, 5, 6], m07: [1, 2, 4, 5, 6], m08: [1, 2, 3, 6, 7], m09: [1, 2, 4, 5, 6], m10: [1, 2, 3, 5, 8], m11: [1, 2, 4, 5, 7], m12: [2, 3, 5, 6, 7], m13: [1, 2, 4, 5, 7], m14: [1, 3, 4, 6, 7], m15: [1, 3, 4, 5, 7] } }[course] ?? {};
await mkdir(out, { recursive: true });
const b = await open(course, audio);
const save = async (name, q = 0.86) => writeFile(join(out, name), Buffer.from(await b.page.evaluate(q => grab(q), q), 'base64'));
const stamp = t => { const ms = Math.round(t * 1000), p = (v, n = 2) => String(v).padStart(n, '0'); return `${p(ms / 3600000 | 0)}:${p((ms / 60000 | 0) % 60)}:${p((ms / 1000 | 0) % 60)}.${p(ms % 1000, 3)}`; };

// where the player stops for the stop-and-think questions: the ends of scenes 2 and 4
const pauses = {}; for (const { id } of modules) { const T = JSON.parse(await readFile(join(audio, `${id}.json`), 'utf8').catch(() => 'null')); if (T) pauses[id] = [T.scenes[2].end, T.scenes[4].end]; }
await writeFile(join(out, 'pauses.json'), JSON.stringify(pauses));

for (const id of ids ? ids.split(',') : modules.map(m => m.id)) {
  const T = await b.load(id), m = modules.find(x => x.id === id), t0 = Date.now();
  await b.page.evaluate(() => still(0, 0.98)); await save(`${id}.jpg`);
  for (let i = 1; i <= 5; i++) { await b.page.evaluate(([n, f]) => still(n, f), [SCENES[id]?.[i - 1] ?? i, MOMENT[`${id}-${i}`] ?? 0.97]); await save(`${id}-${i}.jpg`); }
  if (process.env.STILLS) continue;
  await writeFile(join(out, `${id}.vtt`), 'WEBVTT\n\n' + T.cues.map(c => `${stamp(c.start)} --> ${stamp(c.end)}\n${c.text}\n`).join('\n'));

  const music = join(tmpdir(), `${id}-bed-${process.pid}.f32`);
  await writeFile(music, bed(T.duration, T.scenes.slice(1).map(s => s.start), m.strand, Number(id.slice(1))));
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-i', join(audio, `${id}.wav`), '-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', music,
    '-filter_complex', '[1:a]aformat=channel_layouts=stereo,asplit[v][k];[2:a]volume=0.55[m];[m][k]sidechaincompress=threshold=0.02:ratio=4:attack=60:release=700[d];[v][d]amix=inputs=2:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000[a]',
    '-map', '0:v', '-map', '[a]', '-c:v', 'libx264', '-preset', 'medium', '-tune', 'animation', '-crf', '24', '-pix_fmt', 'yuv420p', '-g', '96', '-threads', '2', '-c:a', 'aac', '-b:a', '112k', '-t', String(T.duration), '-movflags', '+faststart', join(out, `${id}.mp4`)], { stdio: ['pipe', 'inherit', 'inherit'] });
  const N = Math.ceil(T.duration * FPS), STEP = 12;
  for (let f = 0; f < N; f += STEP) {
    const shots = await b.page.evaluate(([f, n, fps]) => Array.from({ length: n }, (_, i) => { film((f + i) / fps); return grab(0.93); }), [f, Math.min(STEP, N - f), FPS]);
    for (const s of shots) if (!ff.stdin.write(Buffer.from(s, 'base64'))) await once(ff.stdin, 'drain');
  }
  ff.stdin.end(); const [code] = await once(ff, 'close'); await rm(music);
  if (code) throw new Error(`ffmpeg failed on ${id}`);
  console.log(id, `${T.duration.toFixed(1)}s`, `rendered in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
await b.close();
