import test from 'node:test';
import assert from 'node:assert/strict';
import { courseList, courseOf } from '../server/courses.js';

const MODULES = { grade3: 15, grade4: 12, grade5: 14 };
const PER_MODULE = { grade3: 3 }; // questions from each module in the course final exam: 4, or fewer for younger students
for (const { id } of courseList) {
const course = courseOf({ course: id }), { modules, questionsFor } = course;

test(`${id}: the modules cover every content TEKS`, () => {
  assert.equal(modules.length, MODULES[id]);
  assert.deepEqual(Object.keys(course.official).sort(), Object.keys(course.teks).sort());
  assert.deepEqual([...new Set(modules.flatMap(m => m.teks))].sort(), Object.keys(course.teks).sort());
});

for (const m of modules) test(`${id} ${m.id} ${m.title}: has a quiz, a test and a final test, and is well formed`, () => {
  assert.equal(m.video.length, 8); assert.equal(m.reading.length, 5);
  assert.equal(m.quiz.length, 8); assert.equal(m.test.length, 10); assert.equal(m.exam.length, 12); assert.equal(m.final.length, PER_MODULE[id] ?? 4);
  for (const key of ['quiz', 'test', 'exam', 'final']) {
    const qs = m[key], covered = new Set(qs.map(q => q.teks));
    for (const q of qs) {
      assert.ok(m.teks.includes(q.teks), `${key}: ${q.teks} is not taught here`);
      assert.equal(new Set(q.choices).size, q.choices.length, q.stem);
      assert.ok(q.why.length > 20, q.stem);
      if (q.type === 'mc') assert.equal(q.choices.length, 4, q.stem);
      if (q.type === 'multi') { assert.equal(q.correct.length, 2); assert.match(q.stem, /TWO/); }
      for (const r of q.table?.rows ?? []) assert.equal(r.length, q.table.cols.length, q.stem);
    }
    for (const c of m.teks) assert.ok(covered.has(c), `${key} never checks ${c}`);
  }
  assert.equal(m.checks.length, 3); for (const c of m.checks) { assert.equal(c.choices.length, 3); assert.ok(c.correct in c.choices); }
  for (const c of m.lab.practices) assert.ok(course.practices[c], c);
  const text = m.reading.flatMap(r => r.p).join(' ').toLowerCase();
  for (const [w] of m.vocab) assert.ok(text.includes(w.toLowerCase()), `"${w}" is not in the reading`);
});

test(`${id}: every science practice and recurring theme is taught`, () => {
  const taught = new Set(modules.flatMap(m => [...m.lab.practices, ...Object.values(m.more.codes).flat()]));
  assert.deepEqual([...taught].sort(), Object.keys(course.practices).sort());
  assert.equal(Object.keys(course.practices).length, 23);
  for (const m of modules) { assert.ok(course.scopes[m.id]); assert.equal(m.more.build.criteria.length, 3); }
});

test(`${id}: no question is repeated anywhere`, () => {
  const stems = modules.flatMap(m => [...m.quiz, ...m.test, ...m.exam, ...m.final]).map(q => q.stem + q.choices[0]);
  assert.equal(new Set(stems).size, stems.length);
  assert.equal(questionsFor('final').length, modules.length * (PER_MODULE[id] ?? 4));
});

test(`${id}: the longest choice is not a reliable hint`, () => {
  const mcs = modules.flatMap(m => [...m.quiz, ...m.test, ...m.exam, ...m.final]).filter(q => q.type === 'mc');
  const hint = mcs.filter(q => q.choices.slice(1).every(c => c.length < q.choices[0].length));
  console.log(`${id}: correct answer is the longest: ${hint.length}/${mcs.length}`);
  assert.ok(hint.length / mcs.length < 0.5);
});
}
