// Reads a class's work from the database and turns it into grades.
import { byStandard, courseGrade, KINDS, moduleGrade, settingsOf } from './grading.js';
import { courseOf } from './courses.js';

const pct = (p, m) => (m ? (p / m) * 100 : null);

/** Everything known about each student in `cls`, or about one student. */
export function gradebook(db, cls, onlyStudent) {
  const course = courseOf(cls), set = settingsOf(cls);
  const students = onlyStudent ? [onlyStudent] : db.all('SELECT * FROM students WHERE class_id = ? ORDER BY name COLLATE NOCASE, id', cls.id);
  const scope = onlyStudent ? 'student_id = ?' : 'student_id IN (SELECT id FROM students WHERE class_id = ?)', id = onlyStudent?.id ?? cls.id;
  const group = (rows, f) => { const m = new Map(); for (const r of rows) { const k = f(r); m.has(k) ? m.get(k).push(r) : m.set(k, [r]); } return m; };
  const key = r => `${r.student_id}|${r.module_id}`;
  const attempts = group(db.all(`SELECT * FROM attempts WHERE void = 0 AND ${scope} ORDER BY id`, id).map(a => ({ ...a, paper: JSON.parse(a.paper), marks: a.marks && JSON.parse(a.marks) })), key);
  const labs = new Map(db.all(`SELECT * FROM labs WHERE ${scope}`, id).map(r => [key(r), r]));
  const progress = new Map(db.all(`SELECT * FROM progress WHERE ${scope}`, id).map(r => [key(r), r]));
  const overrides = new Map(db.all(`SELECT * FROM overrides WHERE ${scope}`, id).map(r => [`${key(r)}|${r.kind}`, r]));

  return students.map(s => {
    const forStandards = [];
    const cell = (moduleId, kind, earned, state, extra = {}) => {
      const o = overrides.get(`${s.id}|${moduleId}|${kind}`);
      return { score: o ? o.score : earned, earned, state, ...extra, ...(o && { override: { note: o.note, at: o.set_at } }) };
    };
    const modules = course.modules.map(m => {
      const mine = attempts.get(`${s.id}|${m.id}`) ?? [], lab = labs.get(`${s.id}|${m.id}`), p = progress.get(`${s.id}|${m.id}`);
      const quizzes = mine.filter(a => a.kind === 'quiz' && a.state === 'done'), test = mine.find(a => a.kind === 'test'), exam = mine.find(a => a.kind === 'exam');
      const best = quizzes.reduce((b, a) => (!b || a.points / a.max > b.points / b.max ? a : b), null);
      if (quizzes.length) forStandards.push(quizzes.at(-1));
      for (const a of [test, exam]) if (a?.state === 'done') forStandards.push(a);
      const rubric = lab?.rubric ? JSON.parse(lab.rubric) : null;
      const cells = {
        quiz: cell(m.id, 'quiz', best && pct(best.points, best.max), best ? 'done' : mine.some(a => a.kind === 'quiz') ? 'open' : 'none', { tries: quizzes.length, attempt: quizzes.at(-1)?.id, doneAt: quizzes[0]?.submitted ?? null }),
        lab: cell(m.id, 'lab', lab?.state === 'scored' ? pct(Object.values(rubric).reduce((a, b) => a + b, 0), course.rubric.length * 4) : null, lab?.state ?? 'none', { submitted: lab?.submitted, doneAt: lab?.first_submitted ?? null }),
        ...Object.fromEntries([['test', test], ['exam', exam]].map(([k, a]) => [k, cell(m.id, k, a?.state === 'done' ? pct(a.points, a.max) : null, a?.state ?? 'none', { attempt: a?.id, doneAt: a?.submitted ?? null })])),
      };
      return { id: m.id, video: p?.video ?? 0, reading: !!p?.reading, explore: !!p?.explore, videoAt: p?.video_at ?? null, readingAt: p?.reading_at ?? null, exploreAt: p?.explore_at ?? null, ...cells, grade: moduleGrade(Object.fromEntries(KINDS.map(k => [k, cells[k].score])), set.weights) };
    });
    const f = (attempts.get(`${s.id}|final`) ?? []).find(a => a.kind === 'final');
    if (f?.state === 'done') forStandards.push(f);
    const final = cell('final', 'final', f?.state === 'done' ? pct(f.points, f.max) : null, f?.state ?? 'none', { attempt: f?.id, doneAt: f?.submitted ?? null });
    return { id: s.id, name: s.name, username: s.username, localId: s.local_id, kind: s.kind, lastActive: s.last_active, modules, final, grade: courseGrade(modules.map(m => m.grade), final.score, set.finalWeight), standards: byStandard(forStandards) };
  });
}

/** Class totals for each standard, in course order. */
export function classStandards(course, students) {
  return Object.entries(course.teks).map(([code, text]) => {
    const got = students.map(s => s.standards[code]).filter(Boolean);
    return { code, text, students: got.length, pct: pct(got.reduce((a, g) => a + g.points, 0), got.reduce((a, g) => a + g.max, 0)) };
  });
}

export const WORK = ['video', 'explore', 'reading', 'lab', 'quiz', 'test', 'exam']; // the steps of a module, in order
/** Where one student stands on one assignment. A lab counts from the first time it was handed in, so a lab sent back for changes is not late. */
export function workStatus(a, s, now) {
  const m = a.kind === 'final' ? null : s.modules.find(x => x.id === a.module_id), cell = m ? m[a.kind] : s.final; let done, at;
  if (['video', 'reading', 'explore'].includes(a.kind)) { done = a.kind === 'video' ? m.video >= 0.9 : m[a.kind]; at = m[`${a.kind}At`]; }
  else { done = a.kind === 'lab' ? ['submitted', 'scored'].includes(cell.state) : !!cell.doneAt; at = cell.doneAt; if (!done && cell.override) return { status: 'done', at: null, late: false }; } // graded by hand, for example on paper
  if (a.kind === 'lab' && cell.state === 'returned') return { status: 'returned', at, late: false };
  if (done) return { status: 'done', at, late: !!at && at > a.due };
  return { status: now > a.due ? 'missing' : 'todo', at: null, late: false };
}
