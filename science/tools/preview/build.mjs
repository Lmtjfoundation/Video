// Builds a version of the whole app that runs inside one browser tab, for showing it to someone before it is hosted.
// node tools/preview/build.mjs <outDir> <sql-asm.js from the sql.js package>
// The real server code and lessons are used. Only the parts that need Node are swapped, and the class is made up.
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '../..'), [out, sqljs] = process.argv.slice(2);
const read = p => readFile(join(root, p), 'utf8'), put = async (p, s) => { await mkdir(dirname(join(out, p)), { recursive: true }); await writeFile(join(out, p), s); };
const swap = (s, ...pairs) => { for (const [a, b] of pairs) { if (!(a instanceof RegExp ? a.test(s) : s.includes(a))) throw new Error(`Not found: ${a}`); s = s.replaceAll(a, b); } return s; };

await rm(out, { recursive: true, force: true }); await mkdir(out, { recursive: true });
await cp(join(root, 'public/media'), join(out, 'media'), { recursive: true }); await cp(join(root, 'public/fonts'), join(out, 'fonts'), { recursive: true });
await cp(join(root, 'public/icon.svg'), join(out, 'icon.svg')); await cp(sqljs, join(out, 'sql-asm.js'));
await put('app.css', swap(await read('public/app.css'), ['url(/fonts/', 'url(fonts/']) + await readFile(join(root, 'tools/preview/preview.css'), 'utf8'));

for (const f of await readdir(join(root, 'public/js'), { recursive: true })) if (f.endsWith('.js')) {
  let s = (await read(`public/js/${f}`)).replaceAll('/media/', 'media/').replaceAll("'/icon.svg'", "'icon.svg'").replaceAll('location.pathname', 'here.path').replaceAll('location.hash', 'here.hash').replaceAll('localStorage', 'here.store').replaceAll('location.host', "'your website'");
  if (f === 'app.js') s = swap(s, ["history.pushState(null, '', path)", 'here.push(path)'], ["history.replaceState(null, '', '/')", "here.push('/')"]) + "\naddEventListener('switch-user', async () => { me = await api('GET', '/me'); delete root.dataset.role; root.replaceChildren(); draw(true); });\n";
  if (f === 'ui.js') s = swap(s, [/let r; try \{ r = await fetch[\s\S]*?offline: true \}\); \}\n/g, 'const r = await here.call(method, path, body);\n'], ["const out = await r.json().catch(() => ({ error: 'The server sent something unexpected. Try again.' }));", 'const out = r.body;']);
  await put(`js/${f}`, s);
}
for (const f of ['api.js', 'grading.js', 'records.js', 'courses.js']) await put(`server/${f}`, (await read(`server/${f}`)).replaceAll("'node:crypto'", "'./chance.js'"));
await put('server/chance.js', 'export const randomInt = (a, b) => (b == null ? Math.floor(Math.random() * a) : a + Math.floor(Math.random() * (b - a)));\n');
const auth = await read('server/auth.js');
await put('server/auth.js', `// Preview only: passwords are not protected here, because every account is made up.\nimport { randomInt } from './chance.js';\nexport const hashSecret = async s => s, checkSecret = async (s, stored) => s === stored, newToken = () => crypto.randomUUID(), tokenHash = t => t;\n${swap(auth.slice(auth.indexOf('export const PICTURES')), [' sweep.unref();', ''])}`);
await put('server/sheets.js', swap(await read('server/sheets.js'), ["import { crc32, deflateRawSync } from 'node:zlib';", "import { Buffer, crc32 } from './bytes.js';"], ['deflateRawSync(data)', 'data'], ['h.writeUInt16LE(8, 8)', 'h.writeUInt16LE(0, 8)'])); // stored, not compressed
await put('server/bytes.js', await read('tools/preview/bytes.js')); await put('server/api.js', `import { Buffer } from './bytes.js';\n${await readFile(join(out, 'server/api.js'), 'utf8')}`);
await put('server/schema.js', `export const SCHEMA = \`${/const SCHEMA = `([\s\S]*?)`;/.exec(await read('server/db.js'))[1]}\`;\n`);
const pauses = {}; for (const c of await readdir(join(root, 'public/media'))) try { pauses[c] = JSON.parse(await read(`public/media/${c}/pauses.json`)); } catch { /* not a course folder */ }
for (const f of await readdir(join(root, 'content'), { recursive: true })) if (f.endsWith('.js')) {
  let s = await read(`content/${f}`);
  if (f === 'course.js') s = swap(s, ["import { readFileSync } from 'node:fs';\n", ''], ['`/media/${id}/${m.id}`', '`media/${id}/${m.id}`'], [/const pausesOf = .*\n/g, `const pausesOf = id => (${JSON.stringify(pauses)})[id] ?? {};\n`]);
  await put(`content/${f}`, s);
}
await put('demo.js', await read('tools/preview/demo.js')); await put('index.html', await read('tools/preview/index.html'));
console.log('Built', out);
