// Contact sheet: node tools/video/sheet.mjs <course> <audioDir> <outDir> [ids]. Four moments of each scene.
import { writeFile, mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { open } from './browser.mjs';
const [course, audio, out, ids = ''] = process.argv.slice(2);
const list = ids ? ids.split(',') : Array.from({ length: 12 }, (_, i) => `m${String(i + 1).padStart(2, '0')}`);
await mkdir(out, { recursive: true });
const b = await open(course, audio);
for (const id of list) {
  await b.load(id); const files = [];
  for (let i = 1; i <= 8; i++) for (const f of [0.35, 0.66, 0.97]) { const p = `${out}/${id}-${i}-${f}.jpg`; await writeFile(p, Buffer.from(await b.page.evaluate(([i, f]) => { still(i, f); return grab(0.85); }, [i, f]), 'base64')); files.push(p); }
  execFileSync('montage', [...files, '-tile', '6x4', '-geometry', '310x174+4+4', `${out}/${id}.jpg`]);
}
await b.close();
