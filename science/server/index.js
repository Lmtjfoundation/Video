import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.js';
import { createApi, Problem } from './api.js';
import { newCode } from './auth.js';

const PUBLIC = resolve(dirname(fileURLToPath(import.meta.url)), '../public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.json': 'application/json; charset=utf-8', '.mp4': 'video/mp4', '.vtt': 'text/vtt; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json' };
const SAFE = {
  'content-security-policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
  'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin', 'permissions-policy': 'camera=(), microphone=(), geolocation=()',
};

async function readJson(req) {
  if (!/^application\/json\b/.test(req.headers['content-type'] ?? '')) throw new Problem(415, 'Send JSON.');
  let size = 0; const parts = [];
  for await (const c of req) { if ((size += c.length) > 256 * 1024) throw new Problem(413, 'That is too much to send at once.'); parts.push(c); }
  try { return JSON.parse(Buffer.concat(parts).toString() || '{}'); } catch { throw new Problem(400, 'That request could not be read.'); }
}

async function sendFile(req, res, path) {
  let name; try { name = decodeURIComponent(path); } catch { name = '/'; }
  let file = normalize(join(PUBLIC, name)); if (file !== PUBLIC && !file.startsWith(PUBLIC + sep)) { res.writeHead(404, SAFE).end('Not found'); return; }
  let info = file.includes('\0') ? null : await stat(file).catch(() => null);
  if (!info?.isFile()) {
    if (extname(file)) { res.writeHead(404, SAFE).end('Not found'); return; }
    file = join(PUBLIC, 'index.html'); info = await stat(file);
  }
  const ext = extname(file), tag = `"${info.size.toString(36)}-${Math.trunc(info.mtimeMs).toString(36)}"`;
  const head = { ...SAFE, 'content-type': TYPES[ext] ?? 'application/octet-stream', etag: tag, 'accept-ranges': 'bytes', 'cache-control': ext === '.woff2' ? 'public, max-age=31536000' : /^\.(mp4|jpg|webp)$/.test(ext) ? 'public, max-age=86400' : 'no-cache' };
  if (req.headers['if-none-match'] === tag) { res.writeHead(304, head).end(); return; }
  let start = 0, end = info.size - 1, code = 200;
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
  if (range && (range[1] || range[2])) {
    if (range[1]) { start = Number(range[1]); if (range[2]) end = Math.min(end, Number(range[2])); } else start = Math.max(0, info.size - Number(range[2]));
    if (start > end || start >= info.size) { res.writeHead(416, { ...SAFE, 'content-range': `bytes */${info.size}` }).end(); return; }
    code = 206; head['content-range'] = `bytes ${start}-${end}/${info.size}`;
  }
  head['content-length'] = end - start + 1; res.writeHead(code, head);
  if (req.method === 'HEAD') { res.end(); return; }
  createReadStream(file, { start, end }).on('error', () => res.destroy()).pipe(res);
}

export function createApp({ db, setupCode, trustProxy = false, ...rest }) {
  const handle = createApi({ db, setupCode, ...rest });
  return createServer(async (req, res) => {
    const path = new URL(req.url, 'http://x').pathname.replace(/\/{2,}/g, '/');
    try {
      if (!path.startsWith('/api/')) { if (req.method !== 'GET' && req.method !== 'HEAD') throw new Problem(405, 'That is not allowed here.'); return await sendFile(req, res, path); }
      const https = req.socket.encrypted || (trustProxy && /^https/.test(req.headers['x-forwarded-proto'] ?? ''));
      let body = {};
      if (req.method !== 'GET') { // only this site's own pages may change anything
        const from = req.headers.origin; if (from && URL.parse(from)?.host !== req.headers.host) throw new Problem(403, 'That request came from another site.');
        body = await readJson(req);
      }
      const ip = (trustProxy && req.headers['x-forwarded-for']?.split(',').at(-1).trim()) || req.socket.remoteAddress || '';
      const token = /(?:^|;\s*)sid=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1];
      const out = await handle({ method: req.method, path, body, token, ip }), head = { ...SAFE, 'cache-control': 'no-store' };
      if (out?.data instanceof Buffer) { res.writeHead(200, { ...head, 'content-type': out.type, 'content-disposition': `attachment; filename="${out.file}"` }).end(out.data); return; }
      const { session, ...send } = out;
      if (session !== undefined) head['set-cookie'] = `sid=${session?.token ?? ''}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${session?.maxAge ?? 0}${https ? '; Secure' : ''}`;
      res.writeHead(200, { ...head, 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify(send));
    } catch (e) {
      const known = e instanceof Problem; if (!known) console.error(new Date().toISOString(), req.method, path, e);
      if (res.headersSent) { res.destroy(); return; }
      res.writeHead(known ? e.status : 500, { ...SAFE, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...(e.extra?.wait && { 'retry-after': e.extra.wait }) }).end(JSON.stringify({ error: known ? e.message : 'Something went wrong on the server. Your saved work is safe. Try again.' }));
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = resolve(process.env.DATA_DIR ?? join(PUBLIC, '../data')); await mkdir(dir, { recursive: true });
  // The setup code lets a teacher make an account. Without SETUP_CODE, one is made once and kept beside the database.
  const codeFile = join(dir, 'setup-code.txt'), setupCode = process.env.SETUP_CODE || (await readFile(codeFile, 'utf8').catch(async () => { const c = newCode(10); await writeFile(codeFile, c, { mode: 0o600 }); return c; })).trim();
  const db = openDb(join(dir, 'science.db')), port = Number(process.env.PORT ?? 3000);
  const server = createApp({ db, setupCode, trustProxy: process.env.TRUST_PROXY === '1' }).listen(port, process.env.HOST ?? '0.0.0.0', () => {
    console.log(`Lone Star Science is running at http://localhost:${port}`); if (!process.env.SETUP_CODE) console.log(`Teacher setup code: ${setupCode}`);
  });
  for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { server.close(() => { db.close(); process.exit(0); }); server.closeIdleConnections(); setTimeout(() => process.exit(0), 3000).unref(); });
}
