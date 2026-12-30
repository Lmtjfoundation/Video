import test from 'node:test';
import assert from 'node:assert/strict';
import { modules, course } from '../content/grade4/index.js';
import { finish, setup } from './help.js';

const HOUR = 3600e3, inHours = (n, from = Date.now()) => new Date(from + n * HOUR).toISOString();
async function room(t, names = ['Ava', 'Ben']) {
  const time = { now: Date.now() }, x = await setup(t, { now: () => new Date(time.now) }), tc = await x.teacher(), { cls, cards } = await x.roster(tc, names);
  return { ...x, time, tc, cls, cards, kids: await Promise.all(cards.map(c => x.student(cls, c))), at: `/api/t/classes/${cls.id}` };
}
const updates = async s => (await s.get('/api/updates')).body;

test('assigning work opens it, tells every student, and tracks who finished', async t => {
  const { tc, at, kids: [ava, ben], time } = await room(t); await tc.patch(at, { closed: ['m02'] }); assert.equal((await ava.get('/api/modules/m02')).status, 403);
  assert.equal((await tc.post(`${at}/assignments`, { module: 'm02', kinds: ['quiz', 'reading'], due: inHours(24), note: 'Use your notebook', tz: 'America/Chicago' })).status, 200);
  assert.equal((await ava.get('/api/modules/m02')).status, 200);
  for (const s of [ava, ben]) { const u = await updates(s); assert.equal(u.unread, 1); assert.deepEqual([u.notices[0].type, u.notices[0].kinds, u.notices[0].note, u.notices[0].title], ['assigned', ['reading', 'quiz'], 'Use your notebook', modules[1].title]); }
  await finish(ava, 'm02', 'quiz'); await ava.put('/api/modules/m02/progress', { reading: true }); const mine = (await ava.get('/api/course')).body.assignments; assert.deepEqual(mine.map(a => [a.status, !!a.late]), [['done', false], ['done', false]]);
  const list = (await tc.get(`${at}/assignments`)).body, quiz = list.assignments.find(a => a.kind === 'quiz'); assert.equal(list.students, 2); assert.equal(quiz.done, 1); assert.deepEqual(quiz.left.map(s => s.name), ['Ben']);
  time.now += 25 * HOUR; const b2 = await ben.get('/api/course'); assert.equal(b2.status, 401, 'student sign-ins end after a school day');
});
test('work after the deadline is accepted and marked late; early work stays on time', async t => {
  const { tc, at, kids: [ava, ben], time } = await room(t); await tc.post(`${at}/assignments`, { module: 'm01', kinds: ['quiz'], due: inHours(1) }); await finish(ava, 'm01', 'quiz'); time.now += 2 * HOUR;
  assert.equal((await ben.get('/api/course')).body.assignments[0].status, 'missing'); await finish(ben, 'm01', 'quiz'); await finish(ava, 'm01', 'quiz');
  assert.deepEqual([(await ben.get('/api/course')).body.assignments[0], (await ava.get('/api/course')).body.assignments[0]].map(a => [a.status, !!a.late]), [['done', true], ['done', false]]);
  assert.match((await tc.get(`${at}/grades.csv`)).status + '', /200/);
});
test('due dates must be real and the same part cannot be assigned twice', async t => {
  const { tc, at, kids: [ava] } = await room(t); const post = b => tc.post(`${at}/assignments`, { module: 'm01', kinds: ['lab'], due: inHours(5), ...b });
  assert.equal((await post({ due: 'soon' })).status, 400); assert.equal((await post({ kinds: [] })).status, 400); assert.equal((await post({ kinds: ['party'] })).status, 400); assert.equal((await post({ module: 'm99' })).status, 404); assert.equal((await post()).status, 200); assert.equal((await post()).status, 409);
  const a = (await tc.get(`${at}/assignments`)).body.assignments[0]; await tc.patch(`/api/t/assignments/${a.id}`, { due: inHours(9) }); await tc.del(`/api/t/assignments/${a.id}`);
  const u = await updates(ava); assert.deepEqual(u.notices.map(n => n.type), ['removed', 'moved', 'assigned']); await ava.post('/api/updates/seen', { upTo: u.notices[1].id }); assert.equal((await updates(ava)).unread, 1); assert.deepEqual((await ava.get('/api/course')).body.assignments, []);
});
test('a final exam assignment opens the final', async t => {
  const { tc, at, kids: [ava] } = await room(t); await tc.post(`${at}/assignments`, { module: 'final', kinds: ['final'], due: inHours(5) }); assert.equal((await ava.post('/api/modules/final/attempts', { kind: 'final' })).status, 200);
});
test('live question: vote, talk, vote again, show; answers stay hidden until shown', async t => {
  const { tc, at, kids: [ava, ben] } = await room(t); assert.equal((await updates(ava)).live, null); await tc.post(`${at}/live`, { module: 'm01', question: 2 });
  let l = (await updates(ava)).live; assert.equal(l.stem, modules[0].checks[2].stem); assert.ok(!('correct' in l) && !('why' in l) && !('counts' in l)); assert.ok(!JSON.stringify((await ava.get('/api/modules/m01')).body).includes(l.stem), 'the lesson does not give the answer away');
  await ava.put(`/api/live/${l.id}`, { choice: 0, round: 1 }); await ava.put(`/api/live/${l.id}`, { choice: 1, round: 1 }); await ben.put(`/api/live/${l.id}`, { choice: 1, round: 1 }); assert.equal((await ben.put(`/api/live/${l.id}`, { choice: 7, round: 1 })).status, 400);
  assert.deepEqual((await tc.get(`${at}/live`)).body.live.counts, [0, 2, 0]); await tc.patch(`${at}/live`, { action: 'again' }); assert.equal((await ava.put(`/api/live/${l.id}`, { choice: 2, round: 1 })).status, 409); await ava.put(`/api/live/${l.id}`, { choice: 2, round: 2 });
  const tl = (await tc.patch(`${at}/live`, { action: 'show' })).body.live; assert.deepEqual([tl.before, tl.counts], [[0, 2, 0], [0, 0, 1]]); l = (await updates(ava)).live; assert.equal(l.correct, modules[0].checks[2].correct); assert.equal((await ben.put(`/api/live/${l.id}`, { choice: 0, round: 2 })).status, 409);
  await tc.patch(`${at}/live`, { action: 'close' }); assert.equal((await updates(ava)).live, null);
});
test('another teacher and other classes cannot touch assignments, live questions or the curriculum settings', async t => {
  const { tc, at, teacher, roster, student, kids: [ava] } = await room(t), other = await teacher('other'); await tc.post(`${at}/assignments`, { module: 'm01', kinds: ['quiz'], due: inHours(5) }); const a = (await tc.get(`${at}/assignments`)).body.assignments[0]; await tc.post(`${at}/live`, { module: 'm01', question: 0 });
  for (const r of [other.get(`${at}/assignments`), other.post(`${at}/assignments`, { module: 'm02', kinds: ['quiz'], due: inHours(5) }), other.patch(`/api/t/assignments/${a.id}`, { due: inHours(9) }), other.del(`/api/t/assignments/${a.id}`), other.get(`${at}/live`), other.post(`${at}/live`, { module: 'm01', question: 0 }), other.patch(`${at}/live`, { action: 'close' }), other.get(`${at}/curriculum`), other.patch(at, { scope: { module: 'm01', name: 'x' } })]) assert.equal((await r).status, 404);
  const o = await roster(other, ['Zed']), zed = await student(o.cls, o.cards[0]), { live } = await updates(ava); assert.equal((await zed.put(`/api/live/${live.id}`, { choice: 0, round: 1 })).status, 409); assert.equal((await updates(zed)).unread, 0); assert.equal((await ava.get(`${at}/live`)).status, 403);
});
test('explore progress is saved and cannot be taken back', async t => {
  const { kids: [ava] } = await room(t); await ava.put('/api/modules/m03/progress', { explore: true }); await ava.put('/api/modules/m03/progress', { explore: false }); assert.equal(!!(await ava.get('/api/course')).body.modules[2].explore, true);
});
test('lab scores, send-backs and released answers reach the student as updates', async t => {
  const { tc, at, cards, kids: [ava, ben] } = await room(t), lab = `/api/t/students/${cards[0].id}/labs/m01`, data = { table: [['a', '1']], claim: 'c', evidence: 'e', reasoning: 'r' };
  await ava.put('/api/modules/m01/lab', { data, submit: true }); await tc.post(lab, { sendBack: true, feedback: 'Units' }); await ava.put('/api/modules/m01/lab', { data, submit: true }); await tc.post(lab, { rubric: { data: 3, claim: 3, evidence: 3, reasoning: 3 } });
  await finish(ava, 'm01', 'quiz'); await finish(ava, 'm01', 'test'); await tc.patch(at, { released: ['m01'] }); assert.deepEqual((await updates(ava)).notices.map(n => n.type), ['answers', 'scored', 'returned']); assert.equal((await updates(ben)).unread, 0);
});
test('the curriculum shows the official words of all 20 standards, each taught, quizzed and tested', async t => {
  const { tc, at, kids: [ava] } = await room(t), c = (await ava.get('/api/curriculum')).body, codes = c.modules.flatMap(m => m.standards.map(s => s.code)); assert.equal(new Set(codes).size, 20); assert.deepEqual([...new Set(codes)].sort(), Object.keys(course.official).sort());
  for (const m of c.modules) for (const s of m.standards) { assert.ok(s.text.length > 40, s.code); assert.ok(m.quiz[s.code] > 0 && m.test[s.code] > 0 && m.final[s.code] > 0, `${m.id} ${s.code}`); }
  assert.equal((await tc.patch(at, { scope: { module: 'm01', name: 'Matter', url: 'javascript:alert(1)' } })).status, 400); assert.equal((await tc.patch(at, { scope: { module: 'm01', name: 'Matter', url: 'http://x.test' } })).status, 400); assert.equal((await tc.patch(at, { scope: { module: 'm01', name: 'Matter', url: 'https://x.test/scope' } })).status, 200);
  assert.deepEqual((await ava.get('/api/modules/m01')).body.scope, { name: 'Matter', url: 'https://x.test/scope' }); await tc.patch(at, { scope: { module: 'm01', name: '', url: '' } }); assert.equal((await ava.get('/api/modules/m01')).body.scope.name, 'Matter'); assert.ok(c.modules.every(m => c.scopes[m.id].name));
});
test('every module has three check questions and two pauses inside its video', () => {
  for (const m of modules) { assert.equal(m.checks.length, 3); for (const q of m.checks) { assert.equal(new Set(q.choices).size, 3); assert.ok(q.choices[q.correct] && q.why); } assert.equal(m.pauses.length, 2); assert.ok(0 < m.pauses[0] && m.pauses[0] < m.pauses[1], m.id); }
});

test('a class is made for one course, and lessons are listed by course', async t => {
  const { teacher } = await setup(t), tc = await teacher(), { courses } = (await tc.get('/api/t/courses')).body;
  assert.ok(courses.some(c => c.id === 'grade4' && c.modules === 12));
  for (const c of courses) { const cls = (await tc.post('/api/t/classes', { name: c.title, course: c.id })).body; assert.equal(cls.courseTitle, c.title); assert.equal((await tc.get(`/api/t/classes/${cls.id}`)).body.course.modules.length, c.modules); assert.equal((await tc.get(`/api/t/lessons/${c.id}`)).body.modules.length, c.modules); }
  for (const bad of ['grade99', 'constructor', '__proto__']) { assert.equal((await tc.post('/api/t/classes', { name: 'x', course: bad })).status, 404); assert.equal((await tc.get(`/api/t/lessons/${bad}`)).status, 404); }
});
