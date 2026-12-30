// Runs the real server code inside the page, with a sample class.
import { createApi } from './server/api.js';
import { SCHEMA } from './server/schema.js';
import { courseOf } from './server/courses.js';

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

/* ---- one sample class for each grade ---- */
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone, at = days => new Date(new Date(Date.now() + days * DAY).setHours(15, 30, 0, 0)).toISOString(), rooms = {};
await send('teacher', 'POST', '/signup', { setupCode: 'PREVIEW', name: 'Sample Teacher', username: 'teacher', password: 'sample-password' });
const sample = async ({ course, name, kids, claim, evidence, reasoning, ask }) => {
  const { questionsFor } = courseOf({ course }), who = i => `${course}-${i}`;
  clock = -9 * DAY; const cls = await send('teacher', 'POST', '/t/classes', { name, course });
  const { cards } = await send('teacher', 'POST', `/t/classes/${cls.id}/students`, { students: kids.map(n => ({ name: `${n} (sample)` })), kind: 'words' });
  const set = (module, kinds, due, note = '') => send('teacher', 'POST', `/t/classes/${cls.id}/assignments`, { module, kinds, due: at(due), note, tz: zone });
  const solve = (a, id, kind, wrong) => a.questions.map((q, n) => { if (n < wrong) return q.type === 'order' ? q.choices.map((_, i) => i) : [0]; const src = questionsFor(id, kind).find(s => s.stem === q.stem); return src.correct.map(i => q.choices.indexOf(src.choices[i])); });
  const work = async (i, id, kind, wrong) => { const a = await send(who(i), 'POST', `/modules/${id}/attempts`, { kind }); await send(who(i), 'POST', `/attempts/${a.id}/submit`, { answers: solve(a, id, kind, wrong) }); };
  await set('m01', ['video', 'explore', 'reading', 'lab', 'quiz', 'test'], -3); await set('m01', ['exam'], -1);
  for (const [i, c] of cards.entries()) {
    clock = -6 * DAY; await send(who(i), 'POST', '/login', { role: 'student', classCode: cls.code, username: c.username, secret: c.secret });
    if (i === 5) continue; // one student has not started
    await send(who(i), 'PUT', '/modules/m01/progress', { video: 1, reading: true, explore: true });
    clock = -4 * DAY; await work(i, 'm01', 'quiz', [1, 2, 0, 3, 5][i]); if (i < 4) await work(i, 'm01', 'test', [1, 3, 0, 4][i]);
    if (i < 3) { clock = -2 * DAY; await work(i, 'm01', 'exam', [1, 2, 0][i]); clock = -4 * DAY; }
    if (i < 4) await send(who(i), 'PUT', '/modules/m01/lab', { submit: true, data: { table: Array(8).fill(Array(8).fill('sample')), claim, evidence, reasoning } });
    if (i < 2) { clock = -3 * DAY; await send('teacher', 'POST', `/t/students/${c.id}/labs/m01`, { rubric: { data: 4, claim: 4 - i, evidence: 3, reasoning: 3 + (i === 0) }, feedback: i ? ask : 'Clear evidence. Nice work.' }); }
  }
  clock = -1 * DAY; await set('m02', ['video', 'explore', 'reading', 'quiz'], 2, 'Watch the video before class.'); await set('m02', ['lab', 'test'], 5); await set('m02', ['exam'], 8);
  await send(who(0), 'PUT', '/modules/m02/progress', { video: 1 });
  clock = 0; rooms[course] = { cls, card: cards[0], token: token[who(0)], path: '/' };
};
await sample({ course: 'grade3', name: 'Grade 3 sample class', kids: ['Mia', 'Noah', 'Omar', 'Pia', 'Quinn', 'Rosa'], claim: 'Sample claim: we can use tests to describe any object.', evidence: 'Sample evidence: the block had more mass than the clip, but the block floated and the clip sank.', reasoning: 'Sample reasoning: mass and floating are two different properties.', ask: 'What did the scale show?' });
await sample({ course: 'grade4', name: 'Grade 4 sample class', kids: ['Ana', 'Ben', 'Cruz', 'Dia', 'Eli', 'Faith'], claim: 'Sample claim: each object has its own set of properties.', evidence: 'Sample evidence: the steel clip was pulled by the magnet, and the foil was not.', reasoning: 'Sample reasoning: magnetism is a property that I can test.', ask: 'Tell me which test showed you that.' });
await sample({ course: 'grade5', name: 'Grade 5 sample class', kids: ['Gabe', 'Hana', 'Ivy', 'Jude', 'Kira', 'Leo'], claim: 'Sample claim: we can tell materials apart by testing their properties.', evidence: 'Sample evidence: the metal lit the bulb, and the plastic did not.', reasoning: 'Sample reasoning: a metal is a conductor, so electrical energy can move through it.', ask: 'Which test showed you that?' });
let grade = 'grade4'; token.student = rooms[grade].token;

/* ---- what the app asks for ---- */
const kept = {}, path0 = { student: '/', teacher: '/' };
globalThis.here = {
  path: '/', hash: '',
  store: { getItem: k => { try { return localStorage.getItem('lss-' + k); } catch { return kept[k] ?? null; } }, setItem: (k, v) => { kept[k] = v; try { localStorage.setItem('lss-' + k, v); } catch { /* storage is off */ } } },
  at(path) { const [p, h = ''] = path.split('#'); this.path = p; this.hash = h && '#' + h; path0[as] = path; },
  push(path) { this.at(path); try { history.pushState({ as, path, grade }, ''); } catch { /* no history here */ } },
  async call(method, path, body) { try { return { ok: true, status: 200, body: await send(as, method, path, body) }; } catch (e) { if (!e.status) console.error(e); return { ok: false, status: e.status ?? 500, body: { error: e.message } }; } },
};
const bar = () => { document.querySelectorAll('.previewbar button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.as === as))); document.querySelector('.previewbar select').value = grade; };
const view = async (who, course = grade) => {
  if (as === 'student') Object.assign(rooms[grade], { token: token.student, path: path0.student });
  if (course !== grade) { grade = course; if (who === 'teacher') path0.teacher = `/class/${rooms[grade].cls.id}`; }
  as = who; if (as === 'student') { token.student = rooms[grade].token; path0.student = rooms[grade].path; }
  if (!token[who]) { const { cls, card: c } = rooms[grade]; await send(who, 'POST', '/login', who === 'teacher' ? { role: who, username: 'teacher', secret: 'sample-password' } : { role: who, classCode: cls.code, username: c.username, secret: c.secret }).catch(() => {}); }
  bar(); here.at(path0[who]); dispatchEvent(new Event('switch-user'));
};
document.querySelector('.previewbar').addEventListener('click', e => { const b = e.target.closest('button'); if (b) view(b.dataset.as); });
document.querySelector('.previewbar select').addEventListener('change', e => view(as, e.target.value));
addEventListener('popstate', e => { const s = e.state ?? { as: 'student', path: '/', grade: 'grade4' }; if (s.as !== as || s.grade !== grade) { e.stopImmediatePropagation(); view(s.as, s.grade).then(() => { here.at(s.path); dispatchEvent(new Event('switch-user')); }); } else here.at(s.path); });
const { toast } = await import('./js/ui.js'), only = what => toast(`${what} works in the installed app. This preview cannot do it.`);
window.print = () => only('Printing');
const downloads = globalThis.claude?.use?.('downloads');
document.addEventListener('click', async e => {
  const a = e.target.closest?.('a[download]'); if (!a) return; e.preventDefault(); const r = await here.call('GET', a.getAttribute('href').replace(/^\/api/, '')), save = await downloads;
  if (!r.ok) return toast(r.body.error, true); if (!save) return only('The spreadsheet download');
  try { await save.save({ filename: r.body.file, data: new Blob([r.body.data], { type: r.body.type }) }); } catch { toast('The file was not saved.'); }
}, true);
await import('./js/app.js');
