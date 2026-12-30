// Runs the real server code inside the page, with a sample class.
import { createApi } from './server/api.js';
import { SCHEMA } from './server/schema.js';
import { questionsFor } from './content/grade4/index.js';

const raw = new (await initSqlJs()).Database(); raw.exec('PRAGMA foreign_keys = ON;'); raw.exec(SCHEMA);
const cache = new Map(), rows = (sql, v) => { let s = cache.get(sql); if (!s) cache.set(sql, s = raw.prepare(sql)); s.bind(v.map(x => x ?? null)); const out = []; while (s.step()) out.push(s.getAsObject()); s.reset(); return out; };
const db = {
  one: (sql, ...v) => rows(sql, v)[0], all: (sql, ...v) => rows(sql, v),
  run: (sql, ...v) => { rows(sql, v); const changes = raw.getRowsModified(); return { changes, lastInsertRowid: rows('SELECT last_insert_rowid() id', [])[0].id }; },
  tx(fn) { raw.exec('BEGIN'); try { const r = fn(); raw.exec('COMMIT'); return r; } catch (e) { raw.exec('ROLLBACK'); throw e; } },
};
let clock = 0; const DAY = 864e5, handle = createApi({ db, setupCode: 'PREVIEW', now: () => new Date(Date.now() + clock) });
const token = {}; let as = 'student';
const send = async (who, method, path, body = {}) => { const out = await handle({ method, path: '/api' + path, body, token: token[who], ip: 'here' }), { session, ...rest } = out; if (session !== undefined) { token[who] = session?.token; raw.exec('UPDATE sessions SET expires = 9000000000000000'); } return structuredClone(rest); };

/* ---- the sample class ---- */
await send('teacher', 'POST', '/signup', { setupCode: 'PREVIEW', name: 'Sample Teacher', username: 'teacher', password: 'sample-password' });
clock = -9 * DAY; const cls = await send('teacher', 'POST', '/t/classes', { name: 'Sample class' });
const { cards } = await send('teacher', 'POST', `/t/classes/${cls.id}/students`, { students: ['Ana', 'Ben', 'Cruz', 'Dia', 'Eli', 'Faith'].map(n => ({ name: `${n} (sample)` })), kind: 'words' });
const at = days => new Date(new Date(Date.now() + days * DAY).setHours(15, 30, 0, 0)).toISOString(), set = (module, kinds, due, note = '') => send('teacher', 'POST', `/t/classes/${cls.id}/assignments`, { module, kinds, due: at(due), note, tz: Intl.DateTimeFormat().resolvedOptions().timeZone });
await set('m01', ['video', 'explore', 'reading', 'lab', 'quiz', 'test'], -3); await set('m01', ['exam'], -1);
const solve = (a, id, kind, wrong) => a.questions.map((q, n) => { if (n < wrong) return q.type === 'order' ? q.choices.map((_, i) => i) : [0]; const src = questionsFor(id, kind).find(s => s.stem === q.stem); return src.correct.map(i => q.choices.indexOf(src.choices[i])); });
const work = async (who, id, kind, wrong) => { const a = await send(who, 'POST', `/modules/${id}/attempts`, { kind }); await send(who, 'POST', `/attempts/${a.id}/submit`, { answers: solve(a, id, kind, wrong) }); };
for (const [i, c] of cards.entries()) {
  const who = 's' + i; clock = -6 * DAY; await send(who, 'POST', '/login', { role: 'student', classCode: cls.code, username: c.username, secret: c.secret });
  if (i === 5) continue; // one student has not started
  await send(who, 'PUT', '/modules/m01/progress', { video: 1, reading: true, explore: true });
  clock = -4 * DAY; await work(who, 'm01', 'quiz', [1, 2, 0, 3, 5][i]); if (i < 4) await work(who, 'm01', 'test', [1, 3, 0, 4][i]);
  if (i < 3) { clock = -2 * DAY; await work(who, 'm01', 'exam', [1, 2, 0][i]); clock = -4 * DAY; }
  if (i < 4) await send(who, 'PUT', '/modules/m01/lab', { submit: true, data: { table: Array(8).fill(Array(8).fill('sample')), claim: 'Sample claim: each object has its own set of properties.', evidence: 'Sample evidence: the steel clip was pulled by the magnet, and the foil was not.', reasoning: 'Sample reasoning: magnetism is a property that I can test.' } });
  if (i < 2) { clock = -3 * DAY; await send('teacher', 'POST', `/t/students/${c.id}/labs/m01`, { rubric: { data: 4, claim: 4 - i, evidence: 3, reasoning: 3 + (i === 0) }, feedback: i ? 'Tell me which test showed you that.' : 'Clear evidence. Nice work.' }); }
}
clock = -1 * DAY; await set('m02', ['video', 'explore', 'reading', 'quiz'], 2, 'Watch the video before class.'); await set('m02', ['lab', 'test'], 5); await set('m02', ['exam'], 8);
await send('s0', 'PUT', '/modules/m02/progress', { video: 1 });
clock = 0; token.student = token.s0;

/* ---- what the app asks for ---- */
const kept = {}, path0 = { student: '/', teacher: '/' };
globalThis.here = {
  path: '/', hash: '',
  store: { getItem: k => { try { return localStorage.getItem('lss-' + k); } catch { return kept[k] ?? null; } }, setItem: (k, v) => { kept[k] = v; try { localStorage.setItem('lss-' + k, v); } catch { /* storage is off */ } } },
  at(path) { const [p, h = ''] = path.split('#'); this.path = p; this.hash = h && '#' + h; path0[as] = path; },
  push(path) { this.at(path); try { history.pushState({ as, path }, ''); } catch { /* no history here */ } },
  async call(method, path, body) { try { return { ok: true, status: 200, body: await send(as, method, path, body) }; } catch (e) { if (!e.status) console.error(e); return { ok: false, status: e.status ?? 500, body: { error: e.message } }; } },
};
const bar = () => document.querySelectorAll('.previewbar button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.as === as)));
const view = async who => {
  as = who; if (!token[who]) { const c = cards[0]; await send(who, 'POST', '/login', who === 'teacher' ? { role: who, username: 'teacher', secret: 'sample-password' } : { role: who, classCode: cls.code, username: c.username, secret: c.secret }).catch(() => {}); }
  bar(); here.at(path0[who]); dispatchEvent(new Event('switch-user'));
};
document.querySelector('.previewbar').addEventListener('click', e => { const b = e.target.closest('button'); if (b) view(b.dataset.as); });
addEventListener('popstate', e => { const s = e.state ?? { as: 'student', path: '/' }; if (s.as !== as) { path0[s.as] = s.path; e.stopImmediatePropagation(); view(s.as); } else here.at(s.path); });
const { toast } = await import('./js/ui.js'), only = what => toast(`${what} works in the installed app. This preview cannot do it.`);
window.print = () => only('Printing');
const downloads = globalThis.claude?.use?.('downloads');
document.addEventListener('click', async e => {
  const a = e.target.closest?.('a[download]'); if (!a) return; e.preventDefault(); const r = await here.call('GET', a.getAttribute('href').replace(/^\/api/, '')), save = await downloads;
  if (!r.ok) return toast(r.body.error, true); if (!save) return only('The spreadsheet download');
  try { await save.save({ filename: r.body.file, data: new Blob([r.body.data], { type: r.body.type }) }); } catch { toast('The file was not saved.'); }
}, true);
await import('./js/app.js');
