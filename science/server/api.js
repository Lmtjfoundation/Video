import { checkSecret, guard, hashSecret, newCode, newPassphrase, newPictures, newToken, PICTURES, tidySecret, tokenHash } from './auth.js';
import { cleanAnswers, hideKey, KINDS, makePaper, mark, round1, settingsOf } from './grading.js';
import { classStandards, gradebook, WORK, workStatus } from './records.js';
import { courseList, courseOf } from './courses.js';
import { csv, xlsx } from './sheets.js';

export class Problem extends Error { constructor(status, message, extra) { super(message); this.status = status; this.extra = extra; } }
const no = (status, message, extra) => { throw new Problem(status, message, extra); };
const HOURS = { student: 8, teacher: 12 };

const text = (v, max, name) => { const s = String(v ?? '').replace(/\s+/g, ' ').trim(); if (!s) no(400, `Enter ${name}.`); if (s.length > max) no(400, `Keep ${name} under ${max} characters.`); return s; };
const long = (v, max) => String(v ?? '').slice(0, max);
const num = (v, lo, hi, name) => { if (v === '' || v == null || typeof v === 'boolean' || !Number.isFinite(Number(v)) || Number(v) < lo || Number(v) > hi) no(400, `${name} must be a number from ${lo} to ${hi}.`); return Number(v); };

export function createApi({ db, setupCode, now = () => new Date(), limits }) {
  const slow = guard({ now: () => now().getTime(), ...limits });
  const iso = () => now().toISOString();

  /* ---- who is asking ---- */
  const start = (role, id) => {
    const token = newToken(); db.run('DELETE FROM sessions WHERE expires < ?', now().getTime());
    db.run('INSERT INTO sessions (token, role, user_id, expires) VALUES (?, ?, ?, ?)', tokenHash(token), role, id, now().getTime() + HOURS[role] * 3600e3);
    return { token, maxAge: HOURS[role] * 3600 };
  };
  const whoIs = token => {
    const s = token && db.one('SELECT * FROM sessions WHERE token = ? AND expires > ?', tokenHash(token), now().getTime()); if (!s) return null;
    const user = db.one(`SELECT * FROM ${s.role === 'teacher' ? 'teachers' : 'students'} WHERE id = ?`, s.user_id);
    return user && { role: s.role, user };
  };
  const endAll = (role, id) => db.run('DELETE FROM sessions WHERE role = ? AND user_id = ?', role, id);

  /* ---- lookups that also check ownership: someone else's class or student is simply "not found" ---- */
  const myClass = (teacher, id) => db.one('SELECT * FROM classes WHERE id = ? AND teacher_id = ?', Number(id), teacher.id) ?? no(404, 'That class was not found.');
  const myStudent = (teacher, id) => {
    const student = db.one('SELECT s.* FROM students s JOIN classes c ON c.id = s.class_id WHERE s.id = ? AND c.teacher_id = ?', Number(id), teacher.id) ?? no(404, 'That student was not found.');
    return { student, cls: db.one('SELECT * FROM classes WHERE id = ?', student.class_id) };
  };
  const classOf = student => db.one('SELECT * FROM classes WHERE id = ?', student.class_id);
  const lessonsOf = id => courseOf({ course: id }) ?? no(404, 'That course was not found.');
  const moduleOf = (cls, id) => courseOf(cls).modules.find(m => m.id === id) ?? no(404, 'That module was not found.');
  const openModule = (cls, id) => { const m = moduleOf(cls, id); if (settingsOf(cls).closed.includes(id)) no(403, 'Your teacher has not opened this module yet.'); return m; };

  /* ---- students' names and sign-in secrets ---- */
  const freeUsername = (classId, name) => {
    const base = (name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[a-z0-9]+/)?.[0] ?? 'student').slice(0, 14);
    for (let i = 1; ; i++) { const u = i === 1 ? base : base + i; if (!db.one('SELECT 1 FROM students WHERE class_id = ? AND username = ?', classId, u)) return u; }
  };
  const newSecret = kind => (kind === 'pictures' ? newPictures() : newPassphrase());

  /* ---- attempts ---- */
  const viewAttempt = (a, showKey) => {
    const paper = JSON.parse(a.paper), base = { id: a.id, module: a.module_id, kind: a.kind, state: a.state, answers: JSON.parse(a.answers), started: a.started, submitted: a.submitted, teks: undefined };
    if (a.state === 'open') return { ...base, questions: hideKey(paper) };
    const marks = JSON.parse(a.marks), result = { ...base, points: a.points, max: a.max };
    return showKey
      ? { ...result, reviewed: true, questions: paper.map((q, i) => ({ type: q.type, stem: q.stem, choices: q.choices, table: q.table, correct: q.correct, why: q.why, teks: q.teks, mark: marks[i] })) }
      : { ...result, reviewed: false, questions: [] };
  };
  const releaseKey = a => (a.kind === 'exam' ? `${a.module_id}:exam` : a.module_id); // test answers can be shown before the final test, whose answers are shown separately
  const studentSees = (a, cls) => viewAttempt(a, a.kind === 'quiz' || settingsOf(cls).released.includes(releaseKey(a)));
  const finished = (student, moduleId, kind) => db.one("SELECT 1 FROM attempts WHERE student_id = ? AND module_id = ? AND kind = ? AND state = 'done' AND void = 0", student.id, moduleId, kind) || db.one('SELECT 1 FROM overrides WHERE student_id = ? AND module_id = ? AND kind = ?', student.id, moduleId, kind); // online, or graded by hand
  const beginAttempt = (student, cls, moduleId, kind) => db.tx(() => {
    const set = settingsOf(cls), course = courseOf(cls);
    if (moduleId === 'final') { if (kind !== 'final') no(400, 'Unknown assessment.'); } else { openModule(cls, moduleId); if (!['quiz', 'test', 'exam'].includes(kind)) no(400, 'Unknown assessment.'); }
    const live = db.one(`SELECT * FROM attempts WHERE student_id = ? AND module_id = ? AND kind = ? AND void = 0 ${kind === 'quiz' ? "AND state = 'open'" : ''}`, student.id, moduleId, kind);
    if (live) return live;
    if (kind === 'final' && !set.finalOpen) no(403, 'Your teacher has not opened the course final exam yet.');
    if (kind === 'test' && !finished(student, moduleId, 'quiz')) no(403, 'Finish the quiz first. Then the test opens.');
    if (kind === 'exam' && !finished(student, moduleId, 'test')) no(403, 'Finish the test first. Then the final test opens.');
    const paper = makePaper(course.questionsFor(moduleId, kind));
    const { lastInsertRowid } = db.run('INSERT INTO attempts (student_id, module_id, kind, paper, answers, started) VALUES (?, ?, ?, ?, ?, ?)', student.id, moduleId, kind, JSON.stringify(paper), JSON.stringify(paper.map(() => [])), iso());
    return db.one('SELECT * FROM attempts WHERE id = ?', lastInsertRowid);
  });
  const myAttempt = (student, id) => db.one('SELECT * FROM attempts WHERE id = ? AND student_id = ? AND void = 0', Number(id), student.id) ?? no(404, 'That work was not found.');
  const saveAnswers = (a, answers) => {
    const clean = cleanAnswers(JSON.parse(a.paper), answers);
    db.run("UPDATE attempts SET answers = ? WHERE id = ? AND state = 'open'", JSON.stringify(clean), a.id); return clean;
  };

  /* ---- assignments and updates ---- */
  const tell = (studentIds, type, data = {}) => { for (const id of studentIds) { db.run('INSERT INTO notices (student_id, type, data, created) VALUES (?, ?, ?, ?)', id, type, JSON.stringify(data), iso()); db.run('DELETE FROM notices WHERE student_id = ? AND id NOT IN (SELECT id FROM notices WHERE student_id = ? ORDER BY id DESC LIMIT 50)', id, id); } };
  const everyone = cls => db.all('SELECT id FROM students WHERE class_id = ?', cls.id).map(s => s.id);
  const titleOf = (cls, id) => (id === 'final' ? 'Course final exam' : moduleOf(cls, id).title);
  const assigned = cls => db.all('SELECT * FROM assignments WHERE class_id = ? ORDER BY due, module_id, id', cls.id);
  const dueOf = v => { const d = new Date(String(v ?? '')); if (Number.isNaN(d.getTime())) no(400, 'Choose a due date and time.'); if (d <= now()) no(400, 'That time has already passed. Choose a later due date.'); if (d - now() > 400 * 864e5) no(400, 'Choose a due date within the next year.'); return d.toISOString(); };
  const saveSettings = (cls, set) => db.run('UPDATE classes SET settings = ? WHERE id = ?', JSON.stringify(set), cls.id);

  /* ---- live class questions ---- */
  const LIVE_HOURS = 3; // a question left open is put away by itself
  const liveOf = cls => { const l = db.one('SELECT * FROM live WHERE class_id = ?', cls.id); return l && now() - new Date(l.started) < LIVE_HOURS * 3600e3 ? l : null; };
  const counts = (l, n, round) => { const c = Array(n).fill(0); for (const r of db.all('SELECT choice, COUNT(*) n FROM live_answers WHERE live_id = ? AND round = ? GROUP BY choice', l.id, round)) c[r.choice] = r.n; return c; };
  const teacherLive = cls => {
    const l = liveOf(cls); if (!l) return { live: null };
    const q = moduleOf(cls, l.module_id).checks[l.question], c = counts(l, q.choices.length, l.round);
    return { live: { id: l.id, module: l.module_id, question: l.question, state: l.state, round: l.round, stem: q.stem, choices: q.choices, correct: q.correct, why: q.why, counts: c, before: l.round > 1 ? counts(l, q.choices.length, l.round - 1) : null, answered: c.reduce((a, b) => a + b, 0), students: everyone(cls).length } };
  };
  const studentLive = (cls, student) => {
    const l = liveOf(cls); if (!l) return null;
    const q = moduleOf(cls, l.module_id).checks[l.question], mine = db.one('SELECT choice FROM live_answers WHERE live_id = ? AND student_id = ? AND round = ?', l.id, student.id, l.round);
    return { id: l.id, round: l.round, state: l.state, stem: q.stem, choices: q.choices, mine: mine?.choice ?? null, ...(l.state === 'shown' && { correct: q.correct, why: q.why }) };
  };

  const routes = [];
  const on = (method, pattern, role, fn) => routes.push({ method, role, fn, re: new RegExp('^/api' + pattern.replace(/:(\w+)/g, '(?<$1>[\\w-]+)') + '$') });

  /* ================= everyone ================= */
  on('POST', '/signup', null, async ({ body, ip }) => {
    if (slow.wait('signup', ip)) no(429, 'Too many tries. Wait a few minutes.');
    if (tokenHash(String(body.setupCode ?? '').trim()) !== tokenHash(setupCode)) { slow.fail('signup', ip); no(403, 'That setup code is not right. It is printed where the server was started.'); }
    const name = text(body.name, 60, 'your name'), username = text(body.username, 40, 'a username'), password = String(body.password ?? '');
    if (!/^[\w.@-]{3,40}$/.test(username)) no(400, 'Use 3 or more letters, numbers, dots or dashes for your username.');
    if (password.length < 10) no(400, 'Use a password with at least 10 characters.');
    const hash = await hashSecret(password);
    if (db.one('SELECT 1 FROM teachers WHERE username = ?', username)) no(409, 'That username is taken. Try another.');
    const { lastInsertRowid } = db.run('INSERT INTO teachers (name, username, hash, created) VALUES (?, ?, ?, ?)', name, username, hash, iso());
    return { session: start('teacher', Number(lastInsertRowid)), role: 'teacher', name };
  });
  on('POST', '/login', null, async ({ body, ip }) => {
    const teacher = body.role === 'teacher', username = String(body.username ?? '').trim().slice(0, 60), code = String(body.classCode ?? '').trim().toUpperCase().slice(0, 12);
    const account = teacher ? `t|${username.toLowerCase()}` : `s|${code}|${username.toLowerCase()}`, wait = slow.wait(account, ip);
    if (wait) no(429, `Too many tries. Wait ${Math.ceil(wait / 60)} minute${wait > 60 ? 's' : ''}, or ask your teacher for a new password.`, { wait });
    const user = teacher ? db.one('SELECT * FROM teachers WHERE username = ?', username) : db.one('SELECT s.* FROM students s JOIN classes c ON c.id = s.class_id WHERE c.code = ? AND s.username = ?', code, username);
    const good = await checkSecret((teacher ? String(body.secret ?? '') : tidySecret(body.secret)).slice(0, 200), user?.hash);
    if (!good) { slow.fail(account, ip); no(401, teacher ? 'That username or password is not right.' : 'That does not match. Check your class code, username and password.'); }
    slow.clear(account);
    if (!teacher) db.run('UPDATE students SET last_active = ? WHERE id = ?', iso(), user.id);
    return { session: start(teacher ? 'teacher' : 'student', user.id), role: teacher ? 'teacher' : 'student', name: user.name };
  });
  on('POST', '/logout', null, ({ token }) => { if (token) db.run('DELETE FROM sessions WHERE token = ?', tokenHash(token)); return { session: null }; });
  on('GET', '/me', null, ({ who }) => {
    if (!who) return { role: null, pictures: PICTURES };
    if (who.role === 'teacher') return { role: 'teacher', name: who.user.name, username: who.user.username, pictures: PICTURES };
    return { role: 'student', name: who.user.name, className: classOf(who.user).name, pictures: PICTURES };
  });

  /* ================= students ================= */
  const outline = m => ({ id: m.id, media: m.media, title: m.title, strand: m.strand, question: m.question, teks: m.teks });
  const scopeOf = (course, set, id) => set.scopes?.[id] ?? { name: course.scopes[id], url: '', suggested: true }; // the teacher's own choice, or the matching name
  const curriculum = (course, set) => ({
    title: course.title, label: course.label, rule: course.rule, review: course.review, strands: course.strands, scopes: Object.fromEntries(course.modules.map(m => [m.id, scopeOf(course, set, m.id)])),
    modules: course.modules.map(m => { const n = key => Object.fromEntries(m.teks.map(t => [t, m[key].filter(q => q.teks === t).length])); return { ...outline(m), standards: m.teks.map(t => ({ code: t, text: course.official[t] })), reading: m.reading.map(r => r.h), words: m.vocab.map(v => v[0]), lab: { title: m.lab.title, question: m.lab.question, practices: m.lab.practices.map(p => [p, course.practices[p]]) }, more: { model: m.more.model.name, build: m.more.build.title, person: m.more.person.name, job: m.more.job.name, codes: [...new Set(Object.values(m.more.codes).flat())].sort().map(p => [p, course.practices[p]]) }, quiz: n('quiz'), test: n('test'), exam: n('exam'), final: n('final') }; }),
  });
  on('GET', '/curriculum', 'student', ({ who }) => { const cls = classOf(who.user); return curriculum(courseOf(cls), settingsOf(cls)); });
  on('GET', '/t/classes/:id/curriculum', 'teacher', ({ who, p }) => { const cls = myClass(who.user, p.id); return curriculum(courseOf(cls), settingsOf(cls)); });
  const forStudent = (s, set, course) => ({
    grade: round1(s.grade), final: { ...s.final, score: round1(s.final.score), open: set.finalOpen },
    modules: s.modules.map((m, i) => ({ ...outline(course.modules[i]), open: !set.closed.includes(m.id), video: m.video, reading: m.reading, explore: m.explore, grade: round1(m.grade), ...Object.fromEntries(KINDS.map(k => [k, { ...m[k], score: round1(m[k].score) }])) })),
  });
  on('GET', '/course', 'student', ({ who }) => {
    const cls = classOf(who.user), course = courseOf(cls), set = settingsOf(cls), [s] = gradebook(db, cls, who.user);
    return { assignments: assigned(cls).map(a => ({ id: a.id, module: a.module_id, title: titleOf(cls, a.module_id), kind: a.kind, due: a.due, note: a.note, ...workStatus(a, s, iso()) })), title: course.title, strands: course.strands, teks: course.teks, weights: set.weights, finalWeight: set.finalWeight, finalCount: course.questionsFor('final').length, className: cls.name, ...forStudent(s, set, course) };
  });
  on('GET', '/modules/:id', 'student', ({ who, p }) => {
    const cls = classOf(who.user), course = courseOf(cls), set = settingsOf(cls), m = openModule(cls, p.id), [s] = gradebook(db, cls, who.user);
    const { quiz, test, exam, final, video, ...lesson } = m, due = Object.fromEntries(assigned(cls).filter(a => a.module_id === p.id).map(a => [a.kind, { due: a.due, note: a.note, ...workStatus(a, s, iso()) }])), { teacherNote, ...lab } = m.lab, row = db.one('SELECT * FROM labs WHERE student_id = ? AND module_id = ?', who.user.id, m.id);
    return {
      ...lesson, checks: m.checks.slice(0, 2), lab, due, scope: scopeOf(course, set, m.id), counts: { quiz: quiz.length, test: test.length, exam: exam.length }, rubric: course.rubric, teksText: Object.fromEntries(m.teks.map(t => [t, course.teks[t]])),
      transcript: [m.hook, ...video, m.recap], work: forStudent(s, set, course).modules.find(x => x.id === m.id),
      labWork: row ? { data: JSON.parse(row.data), state: row.state, feedback: row.state === 'draft' || row.state === 'submitted' ? '' : row.feedback, rubric: row.state === 'scored' ? JSON.parse(row.rubric) : null } : null,
    };
  });
  on('PUT', '/modules/:id/progress', 'student', ({ who, p, body }) => {
    const m = openModule(classOf(who.user), p.id), video = Math.min(1, Math.max(0, Number(body.video) || 0));
    const read = body.reading ? 1 : 0, explored = body.explore ? 1 : 0, t = iso();
    db.run(`INSERT INTO progress (student_id, module_id, video, reading, explore, video_at, reading_at, explore_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT DO UPDATE SET video = MAX(video, excluded.video), reading = MAX(reading, excluded.reading), explore = MAX(explore, excluded.explore), video_at = COALESCE(video_at, excluded.video_at), reading_at = COALESCE(reading_at, excluded.reading_at), explore_at = COALESCE(explore_at, excluded.explore_at)`,
      who.user.id, m.id, video, read, explored, video >= 0.9 ? t : null, read ? t : null, explored ? t : null);
    return { ok: true };
  });
  on('POST', '/modules/:id/attempts', 'student', ({ who, p, body }) => { const cls = classOf(who.user); return studentSees(beginAttempt(who.user, cls, p.id, String(body.kind)), cls); });
  on('GET', '/attempts/:id', 'student', ({ who, p }) => studentSees(myAttempt(who.user, p.id), classOf(who.user)));
  on('PUT', '/attempts/:id', 'student', ({ who, p, body }) => {
    const a = myAttempt(who.user, p.id); if (a.state !== 'open') no(409, 'This was already handed in.');
    saveAnswers(a, body.answers); return { saved: true };
  });
  on('POST', '/attempts/:id/submit', 'student', ({ who, p, body }) => db.tx(() => {
    const a = myAttempt(who.user, p.id), cls = classOf(who.user);
    if (a.state === 'open') { // a second submit, from another tab, changes nothing and returns the first result
      const answers = Array.isArray(body.answers) ? saveAnswers(a, body.answers) : JSON.parse(a.answers), r = mark(JSON.parse(a.paper), answers);
      db.run("UPDATE attempts SET state = 'done', points = ?, max = ?, marks = ?, submitted = ? WHERE id = ?", r.points, r.max, JSON.stringify(r.marks), iso(), a.id);
    }
    return studentSees(db.one('SELECT * FROM attempts WHERE id = ?', a.id), cls);
  }));
  on('PUT', '/modules/:id/lab', 'student', ({ who, p, body }) => {
    const m = openModule(classOf(who.user), p.id), d = body.data ?? {}, { rows, cols } = m.lab.table;
    const data = { table: rows.map((_, r) => cols.slice(1).map((_, c) => long(d.table?.[r]?.[c], 300))), claim: long(d.claim, 3000), evidence: long(d.evidence, 3000), reasoning: long(d.reasoning, 3000) };
    const row = db.one('SELECT state FROM labs WHERE student_id = ? AND module_id = ?', who.user.id, m.id);
    if (row?.state === 'submitted' || row?.state === 'scored') no(409, 'This lab was already handed in.');
    if (body.submit) {
      const blank = [['your claim', data.claim], ['your evidence', data.evidence], ['your reasoning', data.reasoning]].filter(([, v]) => !v.trim()).map(([n]) => n);
      if (!data.table.flat().some(v => v.trim())) blank.unshift('your data table');
      if (blank.length) no(400, `Add ${blank.join(', ').replace(/, ([^,]*)$/, ' and $1')} before you hand in the lab.`);
    }
    const state = body.submit ? 'submitted' : row?.state ?? 'draft';
    db.run('INSERT INTO labs (student_id, module_id, data, state, submitted, first_submitted) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT DO UPDATE SET data = excluded.data, state = excluded.state, submitted = COALESCE(excluded.submitted, submitted), first_submitted = COALESCE(first_submitted, excluded.first_submitted)', who.user.id, m.id, JSON.stringify(data), state, body.submit ? iso() : null, body.submit ? iso() : null);
    return { state };
  });

  on('GET', '/updates', 'student', ({ who }) => { // asked for every few seconds, so it stays small
    const cls = classOf(who.user), list = db.all('SELECT * FROM notices WHERE student_id = ? ORDER BY id DESC LIMIT 30', who.user.id).map(n => { const d = JSON.parse(n.data); return { id: n.id, type: n.type, at: n.created, seen: !!n.seen, ...d, ...(d.module && { title: titleOf(cls, d.module) }) }; });
    return { notices: list, unread: list.filter(n => !n.seen).length, live: studentLive(cls, who.user) };
  });
  on('POST', '/updates/seen', 'student', ({ who, body }) => { db.run('UPDATE notices SET seen = 1 WHERE student_id = ? AND id <= ?', who.user.id, num(body.upTo, 0, Number.MAX_SAFE_INTEGER, 'That')); return { ok: true }; });
  on('PUT', '/live/:id', 'student', ({ who, p, body }) => {
    const cls = classOf(who.user), l = liveOf(cls); if (!l || l.id !== Number(p.id) || l.state !== 'open' || (body.round != null && body.round !== l.round)) no(409, 'Your teacher has moved on from this question.');
    const n = moduleOf(cls, l.module_id).checks[l.question].choices.length, choice = num(body.choice, 0, n - 1, 'The choice'); if (!Number.isInteger(choice)) no(400, 'Pick one of the answers.');
    db.run('INSERT INTO live_answers (live_id, student_id, round, choice) VALUES (?, ?, ?, ?) ON CONFLICT DO UPDATE SET choice = excluded.choice', l.id, who.user.id, l.round, choice); return { live: studentLive(cls, who.user) };
  });

  /* ================= teachers ================= */
  on('PUT', '/t/password', 'teacher', async ({ who, body }) => {
    if (!await checkSecret(String(body.current ?? ''), who.user.hash)) no(403, 'Your current password is not right.');
    if (String(body.next ?? '').length < 10) no(400, 'Use a password with at least 10 characters.');
    db.run('UPDATE teachers SET hash = ? WHERE id = ?', await hashSecret(String(body.next)), who.user.id); endAll('teacher', who.user.id);
    return { session: start('teacher', who.user.id), ok: true };
  });
  const brief = c => ({ id: c.id, name: c.name, course: c.course, courseTitle: courseOf(c).title, code: c.code, students: db.one('SELECT COUNT(*) n FROM students WHERE class_id = ?', c.id).n, toGrade: db.one("SELECT COUNT(*) n FROM labs l JOIN students s ON s.id = l.student_id WHERE s.class_id = ? AND l.state = 'submitted'", c.id).n });
  on('GET', '/t/classes', 'teacher', ({ who }) => ({ classes: db.all('SELECT * FROM classes WHERE teacher_id = ? ORDER BY id', who.user.id).map(brief) }));
  on('POST', '/t/classes', 'teacher', ({ who, body }) => {
    const name = text(body.name, 60, 'a class name'), course = lessonsOf(String(body.course ?? 'grade4')).id; let code; do code = newCode(); while (db.one('SELECT 1 FROM classes WHERE code = ?', code));
    const { lastInsertRowid } = db.run('INSERT INTO classes (teacher_id, course, name, code, created) VALUES (?, ?, ?, ?, ?)', who.user.id, course, name, code, iso());
    return brief(db.one('SELECT * FROM classes WHERE id = ?', lastInsertRowid));
  });
  on('PATCH', '/t/classes/:id', 'teacher', ({ who, p, body }) => {
    const cls = myClass(who.user, p.id), set = settingsOf(cls), ids = courseOf(cls).modules.map(m => m.id), known = (v, extra = []) => [...new Set(v)].filter(x => [...ids, ...extra].includes(x));
    if (body.weights) { const w = Object.fromEntries(KINDS.map(k => [k, num(body.weights[k], 0, 100, 'Each weight')])); if (Math.abs(KINDS.reduce((a, k) => a + w[k], 0) - 100) > 0.01) no(400, 'The quiz, lab, test and final test weights must add up to 100.'); set.weights = w; }
    if (body.finalWeight != null) set.finalWeight = num(body.finalWeight, 0, 100, 'The course final exam weight');
    if (typeof body.finalOpen === 'boolean') set.finalOpen = body.finalOpen;
    if (Array.isArray(body.closed)) set.closed = known(body.closed);
    if (body.scope) { // where this module lives in the teacher's own licensed STEMscopes account
      const id = moduleOf(cls, String(body.scope.module)).id, name = long(body.scope.name, 120).trim(), url = long(body.scope.url, 500).trim(); set.scopes = { ...set.scopes };
      if (url && !(URL.canParse(url) && new URL(url).protocol === 'https:')) no(400, 'Paste the whole link. It starts with https://');
      if (name || url) set.scopes[id] = { name, url }; else delete set.scopes[id];
    }
    const shownBefore = set.released; if (Array.isArray(body.released)) set.released = known(body.released, [...ids.map(x => `${x}:exam`), 'final']);
    db.run('UPDATE classes SET name = ?, settings = ? WHERE id = ?', body.name == null ? cls.name : text(body.name, 60, 'a class name'), JSON.stringify(set), cls.id);
    for (const key of set.released.filter(x => !shownBefore.includes(x))) { const [module, exam] = key.split(':'), kind = exam ?? (module === 'final' ? 'final' : 'test'); tell(db.all("SELECT DISTINCT a.student_id id FROM attempts a JOIN students s ON s.id = a.student_id WHERE s.class_id = ? AND a.module_id = ? AND a.kind = ? AND a.state = 'done' AND a.void = 0", cls.id, module, kind).map(r => r.id), 'answers', { module, kind }); }
    return { settings: set };
  });
  on('DELETE', '/t/classes/:id', 'teacher', ({ who, p, body }) => {
    const cls = myClass(who.user, p.id); if (String(body.confirm ?? '').trim() !== cls.name) no(400, 'Type the class name exactly to delete it.');
    db.run("DELETE FROM sessions WHERE role = 'student' AND user_id IN (SELECT id FROM students WHERE class_id = ?)", cls.id); db.run('DELETE FROM classes WHERE id = ?', cls.id); return { ok: true };
  });
  on('POST', '/t/classes/:id/students', 'teacher', async ({ who, p, body }) => {
    const cls = myClass(who.user, p.id), kind = body.kind === 'pictures' ? 'pictures' : 'words', list = Array.isArray(body.students) ? body.students : [];
    if (!list.length) no(400, 'Enter at least one student.');
    if (list.length > 60) no(400, 'Add up to 60 students at a time.');
    const rows = await Promise.all(list.map(async s => { const secret = newSecret(kind); return { name: text(s.name, 60, 'each student’s name'), localId: long(s.localId, 40).trim(), secret, hash: await hashSecret(secret) }; }));
    return { code: cls.code, className: cls.name, cards: db.tx(() => rows.map(r => {
      const username = freeUsername(cls.id, r.name), { lastInsertRowid } = db.run('INSERT INTO students (class_id, name, username, local_id, kind, hash, created) VALUES (?, ?, ?, ?, ?, ?, ?)', cls.id, r.name, username, r.localId, kind, r.hash, iso());
      return { id: Number(lastInsertRowid), name: r.name, username, kind, secret: r.secret };
    })) };
  });
  on('POST', '/t/classes/:id/secrets', 'teacher', async ({ who, p, body }) => { // new passwords, so cards can be printed again
    const cls = myClass(who.user, p.id), wanted = Array.isArray(body.students) ? body.students.map(Number) : null;
    const list = db.all('SELECT * FROM students WHERE class_id = ? ORDER BY name COLLATE NOCASE', cls.id).filter(s => !wanted || wanted.includes(s.id)); if (!list.length) no(404, 'No students were found.');
    return { code: cls.code, className: cls.name, cards: await Promise.all(list.map(async s => {
      const kind = ['words', 'pictures'].includes(body.kind) ? body.kind : s.kind, secret = newSecret(kind);
      db.run('UPDATE students SET hash = ?, kind = ? WHERE id = ?', await hashSecret(secret), kind, s.id); endAll('student', s.id); slow.clear(`s|${cls.code}|${s.username.toLowerCase()}`);
      return { id: s.id, name: s.name, username: s.username, kind, secret };
    })) };
  });
  on('PATCH', '/t/students/:id', 'teacher', ({ who, p, body }) => {
    const { student: s } = myStudent(who.user, p.id);
    db.run('UPDATE students SET name = ?, local_id = ? WHERE id = ?', body.name == null ? s.name : text(body.name, 60, 'a name'), body.localId == null ? s.local_id : long(body.localId, 40).trim(), s.id); return { ok: true };
  });
  on('DELETE', '/t/students/:id', 'teacher', ({ who, p }) => { const { student: s } = myStudent(who.user, p.id); endAll('student', s.id); db.run('DELETE FROM students WHERE id = ?', s.id); return { ok: true }; });

  const rounded = s => ({ ...s, grade: round1(s.grade), final: { ...s.final, score: round1(s.final.score), earned: round1(s.final.earned) }, modules: s.modules.map(m => ({ ...m, grade: round1(m.grade), ...Object.fromEntries(KINDS.map(k => [k, { ...m[k], score: round1(m[k].score), earned: round1(m[k].earned) }])) })) });
  on('GET', '/t/classes/:id', 'teacher', ({ who, p }) => {
    const cls = myClass(who.user, p.id), course = courseOf(cls), students = gradebook(db, cls);
    return { ...brief(cls), settings: settingsOf(cls), course: { id: course.id, title: course.title, label: course.label, strands: course.strands, modules: course.modules.map(outline), rubric: course.rubric, furtherReading: course.furtherReading }, students: students.map(rounded), standards: classStandards(course, students).map(s => ({ ...s, pct: round1(s.pct) })) };
  });
  on('GET', '/t/students/:id', 'teacher', ({ who, p }) => {
    const { student, cls } = myStudent(who.user, p.id), course = courseOf(cls), [s] = gradebook(db, cls, student);
    return { ...rounded(s), classId: cls.id, className: cls.name, outline: course.modules.map(outline), teks: course.teks };
  });
  on('GET', '/t/students/:id/labs/:module', 'teacher', ({ who, p }) => {
    const { student, cls } = myStudent(who.user, p.id), m = moduleOf(cls, p.module), row = db.one('SELECT * FROM labs WHERE student_id = ? AND module_id = ?', student.id, m.id);
    return { student: { id: student.id, name: student.name }, classId: cls.id, module: outline(m), lab: m.lab, rubricParts: courseOf(cls).rubric, work: row && { data: JSON.parse(row.data), state: row.state, rubric: row.rubric && JSON.parse(row.rubric), feedback: row.feedback, submitted: row.submitted } };
  });
  on('POST', '/t/students/:id/labs/:module', 'teacher', ({ who, p, body }) => {
    const { student, cls } = myStudent(who.user, p.id), m = moduleOf(cls, p.module), row = db.one('SELECT * FROM labs WHERE student_id = ? AND module_id = ?', student.id, m.id), feedback = long(body.feedback, 2000).trim();
    if (!row || row.state === 'draft') no(409, 'This lab has not been handed in yet.');
    if (body.sendBack) { if (!feedback) no(400, 'Write a note so the student knows what to change.'); db.run("UPDATE labs SET state = 'returned', feedback = ? WHERE student_id = ? AND module_id = ?", feedback, student.id, m.id); tell([student.id], 'returned', { module: m.id }); return { state: 'returned' }; }
    if (row.state === 'returned') no(409, 'This lab is with the student for changes.');
    const rubric = Object.fromEntries(courseOf(cls).rubric.map(([k, label]) => { const n = num(body.rubric?.[k], 0, 4, `The ${label} score`); if (!Number.isInteger(n)) no(400, 'Rubric scores are whole numbers.'); return [k, n]; }));
    db.run("UPDATE labs SET state = 'scored', rubric = ?, feedback = ?, scored = ? WHERE student_id = ? AND module_id = ?", JSON.stringify(rubric), feedback, iso(), student.id, m.id); tell([student.id], 'scored', { module: m.id });
    return { state: 'scored' };
  });
  on('GET', '/t/students/:id/attempts/:attempt', 'teacher', ({ who, p }) => {
    const { student } = myStudent(who.user, p.id), a = db.one('SELECT * FROM attempts WHERE id = ? AND student_id = ?', Number(p.attempt), student.id) ?? no(404, 'That work was not found.');
    return { student: { id: student.id, name: student.name }, ...viewAttempt(a, true) };
  });
  const cellOf = (cls, moduleId, kind) => { if (moduleId === 'final' ? kind !== 'final' : !KINDS.includes(kind)) no(400, 'Unknown grade.'); if (moduleId !== 'final') moduleOf(cls, moduleId); };
  on('PUT', '/t/students/:id/grade', 'teacher', ({ who, p, body }) => {
    const { student, cls } = myStudent(who.user, p.id); cellOf(cls, body.module, body.kind);
    db.run('INSERT INTO overrides (student_id, module_id, kind, score, note, set_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT DO UPDATE SET score = excluded.score, note = excluded.note, set_at = excluded.set_at', student.id, body.module, body.kind, num(body.score, 0, 100, 'The grade'), text(body.note, 300, 'a note that says why'), iso());
    tell([student.id], 'grade', { module: body.module, kind: body.kind });
    return { ok: true };
  });
  on('DELETE', '/t/students/:id/grade', 'teacher', ({ who, p, body }) => { const { student } = myStudent(who.user, p.id); db.run('DELETE FROM overrides WHERE student_id = ? AND module_id = ? AND kind = ?', student.id, String(body.module), String(body.kind)); return { ok: true }; });
  on('POST', '/t/students/:id/reopen', 'teacher', ({ who, p, body }) => { // the first try is kept in the database but no longer counts
    const { student } = myStudent(who.user, p.id), module = String(body.module), kind = module === 'final' ? 'final' : body.kind === 'exam' ? 'exam' : 'test', r = db.run('UPDATE attempts SET void = 1 WHERE student_id = ? AND module_id = ? AND kind = ? AND void = 0', student.id, module, kind);
    if (!r.changes) no(404, 'There is no test to reopen.'); tell([student.id], 'reopened', { module, kind }); return { ok: true };
  });
  /* ---- assignments ---- */
  const zone = tz => { try { new Intl.DateTimeFormat('en-US', { timeZone: String(tz) }); return String(tz); } catch { return null; } };
  on('GET', '/t/classes/:id/assignments', 'teacher', ({ who, p }) => {
    const cls = myClass(who.user, p.id), students = gradebook(db, cls), t = iso();
    return { students: students.length, assignments: assigned(cls).map(a => { const all = students.map(s => ({ id: s.id, name: s.name, ...workStatus(a, s, t) })); return { id: a.id, module: a.module_id, title: titleOf(cls, a.module_id), kind: a.kind, due: a.due, note: a.note, done: all.filter(x => x.status === 'done').length, late: all.filter(x => x.late).map(x => ({ id: x.id, name: x.name })), left: all.filter(x => x.status !== 'done').map(x => ({ id: x.id, name: x.name, status: x.status })) }; }) };
  });
  on('POST', '/t/classes/:id/assignments', 'teacher', ({ who, p, body }) => db.tx(() => {
    const cls = myClass(who.user, p.id), set = settingsOf(cls), id = String(body.module), final = id === 'final'; if (!final) moduleOf(cls, id);
    const kinds = (final ? ['final'] : WORK).filter(k => Array.isArray(body.kinds) && body.kinds.includes(k)), due = dueOf(body.due), note = long(body.note, 300).trim(); if (!kinds.length) no(400, 'Choose at least one part to assign.');
    const old = kinds.filter(k => db.one('SELECT 1 FROM assignments WHERE class_id = ? AND module_id = ? AND kind = ?', cls.id, id, k)); if (old.length) no(409, `Already assigned: ${old.map(k => ({ video: 'video', explore: 'explore', reading: 'reading', lab: 'lab', quiz: 'quiz', test: 'test', exam: 'final test', final: 'course final exam' })[k]).join(', ')}. Change the due date in the list instead.`);
    for (const k of kinds) db.run('INSERT INTO assignments (class_id, module_id, kind, due, note, created) VALUES (?, ?, ?, ?, ?, ?)', cls.id, id, k, due, note, iso());
    if (final) set.finalOpen = true; else set.closed = set.closed.filter(x => x !== id); // assigned work has to be open
    set.tz = zone(body.tz) ?? set.tz; saveSettings(cls, set); tell(everyone(cls), 'assigned', { module: id, kinds, due, note }); return { ok: true };
  }));
  const myWork = (teacher, id) => { const a = db.one('SELECT a.* FROM assignments a JOIN classes c ON c.id = a.class_id WHERE a.id = ? AND c.teacher_id = ?', Number(id), teacher.id) ?? no(404, 'That assignment was not found.'); return { a, cls: db.one('SELECT * FROM classes WHERE id = ?', a.class_id) }; };
  on('PATCH', '/t/assignments/:id', 'teacher', ({ who, p, body }) => {
    const { a, cls } = myWork(who.user, p.id), due = body.due == null || body.due === a.due ? a.due : dueOf(body.due), note = body.note == null ? a.note : long(body.note, 300).trim();
    db.run('UPDATE assignments SET due = ?, note = ? WHERE id = ?', due, note, a.id); if (due !== a.due) tell(everyone(cls), 'moved', { module: a.module_id, kinds: [a.kind], due, note }); return { ok: true };
  });
  on('DELETE', '/t/assignments/:id', 'teacher', ({ who, p }) => { const { a, cls } = myWork(who.user, p.id); db.run('DELETE FROM assignments WHERE id = ?', a.id); tell(everyone(cls), 'removed', { module: a.module_id, kinds: [a.kind] }); return { ok: true }; });

  /* ---- live class questions ---- */
  on('GET', '/t/classes/:id/live', 'teacher', ({ who, p }) => teacherLive(myClass(who.user, p.id)));
  on('POST', '/t/classes/:id/live', 'teacher', ({ who, p, body }) => {
    const cls = myClass(who.user, p.id), m = moduleOf(cls, String(body.module)), n = num(body.question, 0, m.checks.length - 1, 'The question'); if (!Number.isInteger(n)) no(400, 'Choose a question.');
    db.tx(() => { db.run('DELETE FROM live WHERE class_id = ?', cls.id); db.run('INSERT INTO live (id, class_id, module_id, question, started) VALUES (?, ?, ?, ?, ?)', now().getTime() * 1000 + Math.trunc(Math.random() * 1000), cls.id, m.id, n, iso()); }); return teacherLive(cls);
  });
  on('PATCH', '/t/classes/:id/live', 'teacher', ({ who, p, body }) => {
    const cls = myClass(who.user, p.id), l = liveOf(cls) ?? no(409, 'No question is open.');
    if (body.action === 'show') db.run("UPDATE live SET state = 'shown' WHERE id = ?", l.id); else if (body.action === 'again') db.run("UPDATE live SET state = 'open', round = round + 1 WHERE id = ?", l.id); else if (body.action === 'close') db.run('DELETE FROM live WHERE id = ?', l.id); else no(400, 'Unknown action.');
    return teacherLive(cls);
  });

  on('GET', '/t/courses', 'teacher', () => ({ courses: courseList }));
  on('GET', '/t/lessons/:course', 'teacher', ({ p }) => { const c = lessonsOf(p.course); return { id: c.id, title: c.title, label: c.label, modules: c.modules.map(outline), courses: courseList }; });
  on('GET', '/t/lessons/:course/:id', 'teacher', ({ p }) => { // lesson preview with the answer key
    const course = lessonsOf(p.course); if (p.id === 'final') return { id: 'final', title: 'Course final exam', courseTitle: course.title, questions: course.questionsFor('final') };
    const m = course.modules.find(x => x.id === p.id) ?? no(404, 'That module was not found.');
    return { ...m, courseTitle: course.title, transcript: [m.hook, ...m.video, m.recap], rubric: course.rubric, teksText: Object.fromEntries(m.teks.map(t => [t, course.teks[t]])), practicesText: Object.fromEntries(m.lab.practices.map(t => [t, course.practices[t]])) };
  });

  const book = cls => {
    const course = courseOf(cls), students = gradebook(db, cls), W = { quiz: 'Quiz', lab: 'Lab', test: 'Test', exam: 'Final test' }, set = settingsOf(cls);
    const grades = [['Student', 'Student ID', 'Username', 'Course grade', 'Course final exam', ...course.modules.flatMap((m, i) => [`${i + 1}. ${m.title}`, ...KINDS.map(k => `M${i + 1} ${W[k]}`)])],
      ...students.map(s => [s.name, s.localId, s.username, round1(s.grade), round1(s.final.score), ...s.modules.flatMap(m => [round1(m.grade), ...KINDS.map(k => round1(m[k].score))])])];
    const codes = Object.keys(course.teks), standards = [['Student', ...codes.map(c => `${c} (%)`)], ...students.map(s => [s.name, ...codes.map(c => (s.standards[c] ? round1(s.standards[c].points / s.standards[c].max * 100) : null))])];
    const said = { none: 'Not started', open: 'Started', done: 'Finished', draft: 'Started', submitted: 'Needs a score', returned: 'Sent back', scored: 'Scored' };
    const day = at => (at ? new Intl.DateTimeFormat('en-US', { timeZone: set.tz ?? 'America/Chicago', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(at)).replace(/\u202f/g, ' ') : null);
    const plan = new Map(assigned(cls).map(a => [`${a.module_id}|${a.kind}`, a])), dates = (s, id, k, c) => { const a = plan.get(`${id}|${k}`), w = a && workStatus(a, s, iso()); return [a ? day(a.due) : null, day(c.doneAt), !w ? null : w.late ? 'Late' : w.status === 'missing' ? 'Missing' : null]; };
    const details = [['Student', 'Module', 'Work', 'Grade used', 'Score earned', 'Status', 'Quiz tries', 'Due', 'First handed in', 'Late', 'Teacher note'], ...students.flatMap(s => [...s.modules.flatMap((m, i) => KINDS.map(k => [s.name, course.modules[i].title, W[k], round1(m[k].score), round1(m[k].earned), said[m[k].state], k === 'quiz' ? m[k].tries : null, ...dates(s, m.id, k, m[k]), m[k].override?.note ?? null])), [s.name, 'Course final exam', 'Final', round1(s.final.score), round1(s.final.earned), said[s.final.state], null, ...dates(s, 'final', 'final', s.final), s.final.override?.note ?? null]])];
    const how = [['How the grades work', ''], ['Class', cls.name], ['Course', course.title], ['Downloaded', iso().slice(0, 10)], ['Module grade', `Quiz ${set.weights.quiz}%, lab ${set.weights.lab}%, test ${set.weights.test}%, final test ${set.weights.exam}%`], ['Course grade', `Average of module grades ${100 - set.finalWeight}%, course final exam ${set.finalWeight}%`], ['Empty cells', 'No score yet. Empty scores are left out of averages; they do not count as zero.'], ['Standards', 'Percent of points on tests, final tests and the course final exam for each TEKS. Quiz answers are used until a test is taken.']];
    return { grades, standards, details, how };
  };
  const file = (cls, ext) => `${cls.name.normalize('NFKD').replace(/[^\w -]+/g, '').trim().replace(/\s+/g, '-') || 'class'}-grades-${iso().slice(0, 10)}.${ext}`;
  on('GET', '/t/classes/:id/grades.xlsx', 'teacher', ({ who, p }) => {
    const cls = myClass(who.user, p.id), b = book(cls);
    return { file: file(cls, 'xlsx'), type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', data: xlsx([{ name: 'Gradebook', rows: b.grades, widths: [24, 14, 14, 13, 17, ...b.grades[0].slice(5).map((_, i) => (i % 5 ? (i % 5 === 4 ? 14 : 9) : 20))] }, { name: 'Standards', rows: b.standards, widths: [24] }, { name: 'Details', rows: b.details, widths: [24, 34, 8, 11, 12, 14, 10, 24, 24, 10, 50] }, { name: 'About', rows: b.how, widths: [22, 90] }]) };
  });
  on('GET', '/t/classes/:id/grades.csv', 'teacher', ({ who, p }) => { const cls = myClass(who.user, p.id); return { file: file(cls, 'csv'), type: 'text/csv; charset=utf-8', data: Buffer.from(csv(book(cls).grades)) }; });

  /** Run one request. Returns what the route returned, or throws a Problem. */
  return async function handle({ method, path, body = {}, token, ip = '' }) {
    let known = false;
    for (const r of routes) {
      const m = r.re.exec(path); if (!m) continue; known = true; if (r.method !== method) continue;
      const who = whoIs(token); if (r.role && who?.role !== r.role) no(who ? 403 : 401, who ? 'This page is for a different kind of account.' : 'Please sign in.');
      return r.fn({ who, p: { ...m.groups }, body: body && typeof body === 'object' ? body : {}, token, ip });
    }
    return known ? no(405, 'That is not allowed here.') : no(404, 'That page was not found.');
  };
}
