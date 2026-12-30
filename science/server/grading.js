// Scoring and grade rules. Nothing here touches the database.
import { randomInt } from 'node:crypto';

export const KINDS = ['quiz', 'lab', 'test', 'exam']; // 'exam' is the final test of one module; 'final' is the exam for the whole course
export const DEFAULTS = { weights: { quiz: 15, lab: 25, test: 30, exam: 30 }, finalWeight: 20, finalOpen: false, closed: [], released: [], scopes: {} };
// Classes made before modules had a final test keep the balance their teacher chose, in the 70% that is left.
const weightsOf = w => { if (!w || w.exam != null) return { ...DEFAULTS.weights, ...w }; const quiz = Math.round(w.quiz * 0.7), lab = Math.round(w.lab * 0.7); return { quiz, lab, test: 70 - quiz - lab, exam: 30 }; };
export const settingsOf = row => { const s = JSON.parse(row.settings || '{}'); return { ...DEFAULTS, ...s, weights: weightsOf(s.weights) }; };

const shuffle = (list, rand) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** One student's own copy of the questions: questions and choices shuffled, key adjusted to match. */
export function makePaper(questions, rand = randomInt) {
  return shuffle(questions, rand).map(q => {
    let perm = shuffle(q.choices.map((_, i) => i), rand);
    if (q.type === 'order' && perm.every((v, i) => v === i)) perm = [...perm.slice(1), perm[0]]; // never hand out the answer
    return { ...q, choices: perm.map(i => q.choices[i]), correct: q.correct.map(i => perm.indexOf(i)) };
  });
}
/** What the browser may see before the work is handed in. */
export const hideKey = paper => paper.map(({ type, stem, choices, table }) => ({ type, stem, choices, table }));

/** Keep only well-formed answers: a list of different choice numbers for each question. */
export function cleanAnswers(paper, answers) {
  return paper.map((q, i) => {
    const a = Array.isArray(answers) ? answers[i] : null;
    if (!Array.isArray(a)) return [];
    const ok = [...new Set(a.filter(n => Number.isInteger(n) && n >= 0 && n < q.choices.length))];
    return q.type === 'mc' ? ok.slice(0, 1) : ok;
  });
}
/** One point per question. Choose-all and ordering questions earn half a point when there is a single mistake. */
export function markOne(q, answer) {
  if (!answer.length) return 0;
  if (q.type === 'mc') return answer[0] === q.correct[0] ? 1 : 0;
  if (q.type === 'multi') {
    const wrong = answer.filter(a => !q.correct.includes(a)).length + q.correct.filter(c => !answer.includes(c)).length;
    return wrong === 0 ? 1 : wrong === 1 ? 0.5 : 0;
  }
  const off = q.correct.filter((c, i) => answer[i] !== c).length; // a single swap puts exactly two out of place
  return answer.length !== q.correct.length ? 0 : off === 0 ? 1 : off === 2 ? 0.5 : 0;
}
export function mark(paper, answers) {
  const marks = paper.map((q, i) => markOne(q, answers[i] ?? []));
  return { marks, points: marks.reduce((a, b) => a + b, 0), max: paper.length };
}

export const round1 = n => (n == null ? null : Math.round((n + Number.EPSILON) * 10) / 10);
/** Weighted average that leaves out parts with no score yet. */
export function average(parts) {
  const have = parts.filter(([score, weight]) => score != null && weight > 0), total = have.reduce((a, [, w]) => a + w, 0);
  return total ? have.reduce((a, [s, w]) => a + s * w, 0) / total : null;
}
export const moduleGrade = (cells, weights) => average(KINDS.map(k => [cells[k], weights[k]]));
export const courseGrade = (moduleGrades, final, finalWeight) => average([[average(moduleGrades.map(g => [g, 1])), 100 - finalWeight], [final, finalWeight]]);

/** Points by standard. Tests and final tests count; quiz answers stand in until there is a test answer. */
export function byStandard(attempts) {
  const sum = {}, quiz = {};
  for (const a of attempts) {
    const into = a.kind === 'quiz' ? quiz : sum;
    a.paper.forEach((q, i) => { const s = (into[q.teks] ??= { points: 0, max: 0 }); s.points += a.marks[i]; s.max += 1; });
  }
  return Object.fromEntries([...new Set([...Object.keys(sum), ...Object.keys(quiz)])].map(t => [t, { ...(sum[t] ?? quiz[t]), quizOnly: !sum[t] }]));
}
