// Opens the drawing page in headless Chromium.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';

const root = new URL('../../', import.meta.url).pathname;
const type = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.webp': 'image/webp' };

export async function open(course, audioDir) {
  const { modules } = await import(`../../content/${course}/index.js`);
  const { chromium } = createRequire(import.meta.url)('playwright');
  const server = createServer(async (q, r) => {
    try { const p = join(root, normalize(q.url.split('?')[0])); const b = await readFile(p); r.writeHead(200, { 'content-type': type[extname(p)] ?? 'text/plain' }); r.end(b); } catch { r.writeHead(404); r.end(); }
  }).listen(0, '127.0.0.1');
  await new Promise(ok => server.once('listening', ok));
  const browser = await chromium.launch();
  const page = await browser.newPage();
  page.on('pageerror', e => { console.error('page error:', e.message); process.exitCode = 1; });
  await page.goto(`http://127.0.0.1:${server.address().port}/tools/video/page.html`);
  await page.waitForFunction('window.ready');
  return {
    page,
    async load(id) {
      const m = modules.find(x => x.id === id), timing = JSON.parse(await readFile(join(audioDir, `${id}.json`)));
      await page.evaluate(([a, b]) => window.load(a, b), [{ id, course, title: m.title, question: m.question, strand: m.strand, vocab: m.vocab }, timing]);
      return timing;
    },
    async close() { await browser.close(); server.close(); },
  };
}
