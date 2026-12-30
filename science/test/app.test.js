import test from 'node:test';
import assert from 'node:assert/strict';
import { finish, setup, solve } from './help.js';
import { average, courseGrade, makePaper, mark, markOne, moduleGrade, settingsOf } from '../server/grading.js';
import { csv } from '../server/sheets.js';
import { modules, questionsFor } from '../content/grade4/index.js';

test('scoring: single, choose-all and ordering questions', () => {
  const mc = { type: 'mc', correct: [2] }, multi = { type: 'multi', correct: [0, 3] }, order = { type: 'order', correct: [3, 1, 0, 2] };
  assert.deepEqual([markOne(mc, [2]), markOne(mc, [1]), markOne(mc, [])], [1, 0, 0]);
  assert.deepEqual([[0, 3], [3, 0], [0], [0, 3, 1], [0, 1], [1, 2]].map(a => markOne(multi, a)), [1, 1, 0.5, 0.5, 0, 0]);
  assert.deepEqual([[3, 1, 0, 2], [1, 3, 0, 2], [1, 0, 3, 2], [3, 1]].map(a => markOne(order, a)), [1, 0.5, 0, 0]);
});
test('every question in the course can be answered correctly after shuffling', () => {
  for (const m of [...modules.map(x => x.id), 'final']) for (const k of m === 'final' ? ['final'] : ['quiz', 'test', 'exam']) { const paper = makePaper(questionsFor(m, k)), r = mark(paper, paper.map(q => q.correct)); assert.equal(r.points, r.max); assert.ok(paper.filter(q => q.type === 'order').every(q => q.correct.some((c, i) => c !== i))); }
});
test('averages leave out missing work and use the weights', () => {
  const w = { quiz: 20, lab: 30, test: 50 };
  assert.equal(moduleGrade({ quiz: 100, lab: 50, test: 80 }, w), 75); assert.equal(moduleGrade({ quiz: 100, lab: null, test: 50 }, w), (100 * 20 + 50 * 50) / 70);
  assert.equal(moduleGrade({ quiz: null, lab: null, test: null }, w), null); assert.equal(courseGrade([80, null, 90], 60, 20), 80); assert.equal(courseGrade([80], null, 20), 80); assert.equal(average([[0, 1], [100, 1]]), 50);
});
test('no page a student can load holds the answer key before the work is handed in', async t => {
  const x = await setup(t), tc = await x.teacher(), { cls, cards } = await x.roster(tc), s = await x.student(cls, cards[0]);
  const lesson = (await s.get('/api/modules/m01')).body; assert.equal(lesson.quiz, undefined); assert.equal(lesson.test, undefined); assert.equal(lesson.final, undefined); assert.equal(lesson.lab.teacherNote, undefined);
  const a = (await s.post('/api/modules/m01/attempts', { kind: 'quiz' })).body;
  for (const q of a.questions) assert.deepEqual(Object.keys(q).filter(k => !['type', 'stem', 'choices', 'table'].includes(k)), []);
  for (const p of ['/content/grade4/m01.js', '/../content/grade4/m01.js', '/%2e%2e/content/grade4/m01.js', '/..%2fcontent/grade4/m01.js', '/../data/science.db']) { const r = await s.get(p); assert.ok(r.status === 404, `${p} → ${r.status}`); }
});
test('quiz: unlimited tries, the best counts, answers are explained', async t => {
  const x = await setup(t), tc = await x.teacher(), { cls, cards } = await x.roster(tc), s = await x.student(cls, cards[0]);
  const good = await finish(s, 'm01', 'quiz'); assert.equal(good.points, good.max); assert.ok(good.questions.every(q => q.why && q.correct));
  const bad = await finish(s, 'm01', 'quiz', []); assert.equal(bad.points, 0);
  const m = (await s.get('/api/course')).body.modules[0]; assert.equal(m.quiz.score, 100); assert.equal(m.quiz.tries, 2);
});
test('test: opens after the quiz, one try, answers hidden until the teacher shows them, teacher can reopen', async t => {
  const x = await setup(t), tc = await x.teacher(), { cls, cards } = await x.roster(tc), s = await x.student(cls, cards[0]);
  assert.equal((await s.post('/api/modules/m01/attempts', { kind: 'test' })).status, 403);
  await finish(s, 'm01', 'quiz'); const r = await finish(s, 'm01', 'test', []); assert.equal(r.points, 0); assert.equal(r.reviewed, false); assert.deepEqual(r.questions, []);
  assert.equal((await s.post('/api/modules/m01/attempts', { kind: 'test' })).body.id, r.id, 'a second try is not given');
  await tc.patch(`/api/t/classes/${cls.id}`, { released: ['m01'] }); assert.equal((await s.get(`/api/attempts/${r.id}`)).body.reviewed, true);
  assert.equal((await tc.post(`/api/t/students/${cards[0].id}/reopen`, { module: 'm01' })).status, 200);
  const again = await finish(s, 'm01', 'test'); assert.notEqual(again.id, r.id); assert.equal(again.points, again.max);
});
test('two tabs handing in the same test leave one graded attempt', async t => {
  const x = await setup(t), tc = await x.teacher(), { cls, cards } = await x.roster(tc), s = await x.student(cls, cards[0]); await finish(s, 'm01', 'quiz');
  const [a, b] = await Promise.all([s.post('/api/modules/m01/attempts', { kind: 'test' }), s.post('/api/modules/m01/attempts', { kind: 'test' })]); assert.equal(a.body.id, b.body.id);
  const right = solve(a.body, 'm01', 'test'), [r1, r2] = await Promise.all([s.post(`/api/attempts/${a.body.id}/submit`, { answers: right }), s.post(`/api/attempts/${a.body.id}/submit`, { answers: [] })]);
  assert.equal(r1.body.points, r2.body.points); assert.equal(x.db.one("SELECT COUNT(*) n FROM attempts WHERE kind = 'test'").n, 1);
  assert.equal((await s.put(`/api/attempts/${a.body.id}`, { answers: [] })).status, 409, 'no changes after it is handed in');
});
test('a refresh in the middle of a test keeps the questions and the saved answers', async t => {
  const x = await setup(t), tc = await x.teacher(), { cls, cards } = await x.roster(tc), s = await x.student(cls, cards[0]); await finish(s, 'm01', 'quiz');
  const a = (await s.post('/api/modules/m01/attempts', { kind: 'test' })).body, answers = a.questions.map((q, i) => (i < 3 ? [0] : [])); await s.put(`/api/attempts/${a.id}`, { answers });
  const s2 = await x.student(cls, cards[0]), b = (await s2.post('/api/modules/m01/attempts', { kind: 'test' })).body; assert.equal(b.id, a.id); assert.deepEqual(b.questions, a.questions); assert.deepEqual(b.answers, answers);
});
test('another teacher cannot see or change a class or its students', async t => {
  const x = await setup(t), one = await x.teacher('one'), two = await x.teacher('two'), { cls, cards } = await x.roster(one), id = cards[0].id;
  for (const [m, p, b] of [['get', `/api/t/classes/${cls.id}`], ['get', `/api/t/classes/${cls.id}/grades.xlsx`], ['get', `/api/t/classes/${cls.id}/grades.csv`], ['patch', `/api/t/classes/${cls.id}`, { name: 'x' }], ['del', `/api/t/classes/${cls.id}`, { confirm: 'Room 12' }], ['post', `/api/t/classes/${cls.id}/students`, { students: [{ name: 'x' }] }], ['post', `/api/t/classes/${cls.id}/secrets`, {}], ['get', `/api/t/students/${id}`], ['patch', `/api/t/students/${id}`, { name: 'x' }], ['del', `/api/t/students/${id}`], ['get', `/api/t/students/${id}/labs/m01`], ['post', `/api/t/students/${id}/labs/m01`, {}], ['put', `/api/t/students/${id}/grade`, { module: 'm01', kind: 'quiz', score: 1, note: 'x' }], ['del', `/api/t/students/${id}/grade`, {}], ['post', `/api/t/students/${id}/reopen`, { module: 'm01' }]]) assert.equal((await two[m](p, b)).status, 404, `${m} ${p}`);
  assert.equal((await one.get(`/api/t/classes/${cls.id}`)).body.students.length, 1);
});
test('students cannot reach teacher pages or another student’s work', async t => {
  const x = await setup(t), tc = await x.teacher(), { cls, cards } = await x.roster(tc, ['Ava', 'Ben']), a = await x.student(cls, cards[0]), b = await x.student(cls, cards[1]);
  for (const p of ['/api/t/classes', `/api/t/classes/${cls.id}`, '/api/t/lessons/grade4/m01']) assert.equal((await a.get(p)).status, 403);
  const w = (await a.post('/api/modules/m01/attempts', { kind: 'quiz' })).body; assert.equal((await b.get(`/api/attempts/${w.id}`)).status, 404); assert.equal((await b.post(`/api/attempts/${w.id}/submit`, { answers: [] })).status, 404);
  assert.equal((await x.client().get('/api/course')).status, 401);
});
test('lab: draft, hand in, send back, hand in again, score', async t => {
  const x = await setup(t), tc = await x.teacher(), { cls, cards } = await x.roster(tc), s = await x.student(cls, cards[0]), at = `/api/t/students/${cards[0].id}/labs/m01`;
  const data = { table: [['solid', '3']], claim: 'c', evidence: 'e', reasoning: 'r' };
  assert.equal((await tc.post(at, { rubric: {} })).status, 409); await s.put('/api/modules/m01/lab', { data: { claim: 'only this' } });
  const short = await s.put('/api/modules/m01/lab', { data: { claim: 'only this' }, submit: true }); assert.equal(short.status, 400); assert.match(short.body.error, /data table, your evidence and your reasoning/);
  assert.equal((await s.put('/api/modules/m01/lab', { data, submit: true })).body.state, 'submitted'); assert.equal((await s.put('/api/modules/m01/lab', { data })).status, 409);
  assert.equal((await tc.get('/api/t/classes')).body.classes[0].toGrade, 1);
  assert.equal((await tc.post(at, { sendBack: true })).status, 400); assert.equal((await tc.post(at, { sendBack: true, feedback: 'Add units.' })).status, 200);
  const l = (await s.get('/api/modules/m01')).body.labWork; assert.equal(l.state, 'returned'); assert.equal(l.feedback, 'Add units.'); await s.put('/api/modules/m01/lab', { data, submit: true });
  assert.equal((await tc.post(at, { rubric: { data: 4, claim: 3, evidence: 5, reasoning: 3 } })).status, 400); assert.equal((await tc.post(at, { rubric: { data: 4, claim: 3, evidence: 3, reasoning: 2 }, feedback: 'Good.' })).status, 200);
  assert.equal((await s.get('/api/course')).body.modules[0].lab.score, 75);
});
test('a changed grade needs a note, keeps the earned score, and can be undone', async t => {
  const x = await setup(t), tc = await x.teacher(), { cls, cards } = await x.roster(tc), s = await x.student(cls, cards[0]), at = `/api/t/students/${cards[0].id}`; await finish(s, 'm01', 'quiz');
  assert.equal((await tc.put(`${at}/grade`, { module: 'm01', kind: 'quiz', score: 70 })).status, 400); assert.equal((await tc.put(`${at}/grade`, { module: 'm01', kind: 'quiz', score: 170, note: 'x' })).status, 400); assert.equal((await tc.put(`${at}/grade`, { module: 'm01', kind: 'quiz', score: '', note: 'x' })).status, 400);
  await tc.put(`${at}/grade`, { module: 'm01', kind: 'quiz', score: 70, note: 'Retake on paper' }); let q = (await tc.get(at)).body.modules[0].quiz; assert.deepEqual([q.score, q.earned, q.override.note], [70, 100, 'Retake on paper']);
  await tc.del(`${at}/grade`, { module: 'm01', kind: 'quiz' }); assert.equal((await tc.get(at)).body.modules[0].quiz.score, 100);
});
test('final exam and modules open only when the teacher opens them', async t => {
  const x = await setup(t), tc = await x.teacher(), { cls, cards } = await x.roster(tc), s = await x.student(cls, cards[0]);
  assert.equal((await s.post('/api/modules/final/attempts', { kind: 'final' })).status, 403); await tc.patch(`/api/t/classes/${cls.id}`, { finalOpen: true, closed: ['m02'] });
  const r = await finish(s, 'final', 'final'); assert.equal(r.max, 48); assert.equal(r.points, 48); assert.equal((await s.get('/api/modules/m02')).status, 403); assert.equal((await s.get('/api/course')).body.grade, 100);
});
test('one mistyped account slows down; the rest of the class on the same address does not', async t => {
  let clock = Date.now(); const x = await setup(t, { now: () => new Date(clock) }), tc = await x.teacher(), names = Array.from({ length: 30 }, (_, i) => `Kid${i}`), { cls, cards } = await x.roster(tc, names, 'pictures');
  const bad = () => x.client().post('/api/login', { role: 'student', classCode: cls.code, username: cards[0].username, secret: 'wrong' }); for (let i = 0; i < 8; i++) assert.equal((await bad()).status, 401); assert.equal((await bad()).status, 429);
  await Promise.all(cards.slice(1).map(c => x.student(cls, c))); clock += 3 * 60e3; await x.student(cls, cards[0]);
});
test('a passphrase works with capitals and spaces; a new one replaces it and signs the student out', async t => {
  const x = await setup(t), tc = await x.teacher(), { cls, cards } = await x.roster(tc, ['Áva Ruiz', 'Ava']); assert.deepEqual(cards.map(c => c.username), ['ava', 'ava2']);
  const s = await x.student(cls, { ...cards[0], secret: ` ${cards[0].secret.toUpperCase().replaceAll('-', ' ')} ` }), { cards: [c] } = (await tc.post(`/api/t/classes/${cls.id}/secrets`, { students: [cards[0].id] })).body;
  assert.equal((await s.get('/api/course')).status, 401); assert.equal((await x.client().post('/api/login', { role: 'student', classCode: cls.code, username: 'ava', secret: cards[0].secret })).status, 401); await x.student(cls, c);
});
test('names that look like formulas export as plain text', async t => {
  const x = await setup(t), tc = await x.teacher(), { cls } = await x.roster(tc, ['=HYPERLINK("http://x","hi")', '+1', '@SUM(A1)', 'Zoë, "Zee"']);
  const c = (await tc.get(`/api/t/classes/${cls.id}/grades.csv`)).body.toString(); assert.match(c, /"'=HYPERLINK\(""http/); assert.match(c, /\r\n'\+1,/); assert.match(c, /\r\n'@SUM/); assert.match(c, /"Zoë, ""Zee"""/); assert.equal(csv([[-3]]), '\ufeff-3\r\n');
  const f = await tc.get(`/api/t/classes/${cls.id}/grades.xlsx`); assert.equal(f.body.subarray(0, 2).toString(), 'PK'); assert.match(f.headers.get('content-disposition'), /Room-12-grades-\d{4}-\d\d-\d\d\.xlsx/);
});
test('requests from other sites, wrong setup codes and bad weights are refused', async t => {
  const x = await setup(t), tc = await x.teacher(), { cls } = await x.roster(tc);
  assert.equal((await tc.post('/api/t/classes', { name: 'x' }, { origin: 'https://evil.example' })).status, 403); assert.equal((await tc.post('/api/t/classes', { name: 'x' }, { 'content-type': 'text/plain' })).status, 415);
  assert.equal((await x.client().post('/api/signup', { setupCode: 'no', name: 'a', username: 'bbb', password: 'long-enough-pw' })).status, 403); assert.equal((await tc.patch(`/api/t/classes/${cls.id}`, { weights: { quiz: 50, lab: 50, test: 50 } })).status, 400);
  assert.match((await x.client().post('/api/login', { role: 'teacher', username: 'teach', secret: 'long-enough-pw' })).headers.get('set-cookie'), /HttpOnly; SameSite=Strict/);
});
test('deleting a student removes all of their work', async t => {
  const x = await setup(t), tc = await x.teacher(), { cls, cards } = await x.roster(tc), s = await x.student(cls, cards[0]); await finish(s, 'm01', 'quiz'); await s.put('/api/modules/m01/progress', { video: 1, reading: true });
  await tc.del(`/api/t/students/${cards[0].id}`); for (const tb of ['students', 'attempts', 'progress', 'labs', 'overrides']) assert.equal(x.db.one(`SELECT COUNT(*) n FROM ${tb}`).n, 0, tb); assert.equal((await s.get('/api/course')).status, 401);
});
test('video files can be read in parts', async t => {
  const x = await setup(t), r = await fetch(`${x.base}/media/grade4/m01.mp4`, { headers: { range: 'bytes=0-99' } }); assert.equal(r.status, 206); assert.equal((await r.arrayBuffer()).byteLength, 100); assert.match(r.headers.get('content-range'), /^bytes 0-99\/\d+$/);
});

test('final test: every module has one, it opens after the test, and it has its own grade, answers and new try', async t => {
  const x = await setup(t), tc = await x.teacher(), { cls, cards } = await x.roster(tc), s = await x.student(cls, cards[0]), start = () => s.post('/api/modules/m01/attempts', { kind: 'exam' }), at = `/api/t/classes/${cls.id}`;
  const lesson = (await s.get('/api/modules/m01')).body; assert.equal(lesson.counts.exam, 12); for (const k of ['quiz', 'test', 'exam', 'final']) assert.equal(lesson[k], undefined, `${k} questions reach the browser`);
  assert.equal((await start()).status, 403); await finish(s, 'm01', 'quiz'); assert.equal((await start()).status, 403); const test1 = await finish(s, 'm01', 'test');
  const r = await finish(s, 'm01', 'exam'); assert.equal(r.points, 12); assert.equal(r.max, 12); assert.equal(r.reviewed, false); assert.equal((await start()).body.id, r.id, 'one try');
  const seen = async id => (await s.get(`/api/attempts/${id}`)).body.reviewed; await tc.patch(at, { released: ['m01'] }); assert.equal(await seen(test1.id), true); assert.equal(await seen(r.id), false);
  await tc.patch(at, { released: ['m01', 'm01:exam', 'm99:exam'] }); assert.equal(await seen(r.id), true); assert.deepEqual((await tc.get(at)).body.settings.released, ['m01', 'm01:exam']);
  await tc.post(`/api/t/students/${cards[0].id}/reopen`, { module: 'm01', kind: 'exam' }); const m = (await s.get('/api/course')).body.modules[0]; assert.equal(m.exam.state, 'none'); assert.equal(m.test.state, 'done');
  const csv = (await tc.get(`${at}/grades.csv`)).body.toString(); assert.match(csv, /M1 Quiz,M1 Lab,M1 Test,M1 Final test/);
});
test('a test graded on paper opens the final test, and a final test can have a due date', async t => {
  const x = await setup(t), tc = await x.teacher(), { cls, cards } = await x.roster(tc), s = await x.student(cls, cards[0]);
  await tc.put(`/api/t/students/${cards[0].id}/grade`, { module: 'm01', kind: 'test', score: 88, note: 'Taken on paper' }); assert.equal((await s.post('/api/modules/m01/attempts', { kind: 'exam' })).status, 200);
  assert.equal((await tc.post(`/api/t/classes/${cls.id}/assignments`, { module: 'm01', kinds: ['exam'], due: new Date(Date.now() + 9e7).toISOString() })).status, 200); assert.equal((await s.get('/api/course')).body.assignments[0].kind, 'exam');
});
test('a class with older weights keeps their balance when the final test is added', () => {
  const w = weights => settingsOf({ settings: JSON.stringify({ weights }) }).weights, sum = o => Object.values(o).reduce((a, b) => a + b, 0);
  assert.deepEqual(w(undefined), { quiz: 15, lab: 25, test: 30, exam: 30 }); assert.deepEqual(w({ quiz: 20, lab: 30, test: 50 }), { quiz: 14, lab: 21, test: 35, exam: 30 }); assert.equal(sum(w({ quiz: 33, lab: 33, test: 34 })), 100); assert.equal(w({ quiz: 10, lab: 20, test: 70, exam: 0 }).exam, 0);
});
