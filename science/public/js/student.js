import { act, api, ask, button, cast, chime, dataTable, due, fill, h, icon, readAloud, say, score, STEP, toast } from './ui.js';
import { explore } from './explore.js';
import { answerKey, further, labGuide, reading, rubricTable, videoPlayer } from './lesson.js';

const STEPS = [['video', 'Watch'], ['explore', 'Explore'], ['reading', 'Read'], ['lab', 'Lab'], ['quiz', 'Quiz'], ['test', 'Test'], ['exam', 'Final test']];
const isDone = (m, k) => (k === 'video' ? m.video >= 0.9 : k === 'reading' || k === 'explore' ? m[k] : k === 'lab' ? ['submitted', 'scored'].includes(m.lab.state) : m[k].state === 'done' || (k === 'quiz' && m.quiz.tries > 0));
const BEFORE = { test: 'quiz', exam: 'test' }, waits = (m, k) => BEFORE[k] && !(isDone(m, BEFORE[k]) || m[BEFORE[k]].override); // the quiz comes before the test, and the test before the final test
const nextStep = m => STEPS.find(([k]) => !isDone(m, k))?.[0];
const marks = m => h('ul.marks', { 'aria-label': 'Steps' }, STEPS.map(([k, name]) => h('li', { class: isDone(m, k) ? 'done' : '', title: name }, icon(isDone(m, k) ? 'check' : k, { size: 16 }), h('span.sr', `${name}: ${isDone(m, k) ? 'done' : 'not done'}`))));

export async function home({ go }) {
  const c = await api('GET', '/course'), open = c.modules.filter(m => m.open), returned = open.find(m => m.lab.state === 'returned');
  const pending = c.assignments.filter(a => a.status !== 'done'), first = pending.find(a => a.module !== 'final' && c.modules.find(m => m.id === a.module)?.open && a.status !== 'returned' && !waits(c.modules.find(m => m.id === a.module), a.kind));
  const now = returned ?? (first && c.modules.find(m => m.id === first.module)) ?? open.find(m => STEPS.some(([k]) => isDone(m, k)) && nextStep(m)) ?? open.find(nextStep), step = returned ? 'lab' : first ? first.kind : now && nextStep(now), n = m => c.modules.indexOf(m) + 1;
  const card = m => h(m.open ? 'a.card' : 'div.card.shut', m.open ? { href: `/m/${m.id}` } : {}, h('img', { src: `${m.media}-1.jpg`, alt: '', loading: 'lazy' }), h('div', h('h3', `${n(m)}. ${m.title}`), m.open ? marks(m) : h('p.hint', icon('lock', { size: 16 }), 'Not open yet'), m.grade != null && h('span.grade', score(m.grade))));
  return { title: 'My science', body: [
    h('h1.sr', 'My science'),
    now ? h('section.now', { class: now.strand }, h('div', h('p.hint', returned ? 'Your teacher sent this lab back with a note' : first ? `Module ${n(now)}. Due ${due(first.due)}` : `Module ${n(now)}`), h('h2', now.title), h('p.lead', now.question), h('a.primary.big', { href: `/m/${now.id}/${step}` }, returned ? 'Fix my lab' : { video: 'Watch the video', explore: 'Start exploring', reading: 'Read the lesson', lab: 'Do the lab', quiz: 'Take the quiz', test: 'Take the test', exam: 'Take the final test' }[step])), h('img', { src: `${now.media}-2.jpg`, alt: '' }))
      : h('section.now.done', h('div', h('h2', 'You finished every open module'), h('p.lead', c.final.open && c.final.state !== 'done' ? 'The course final exam is ready for you.' : 'Look back at any lesson, or see your grades.'), h('a.primary.big', { href: c.final.open && c.final.state !== 'done' ? '/final' : '/grades' }, c.final.open && c.final.state !== 'done' ? 'Go to the course final exam' : 'See my grades'))),
    todo(c),
    Object.entries(c.strands).map(([k, name]) => h('section.strand', { class: k }, h('h2', name), h('div.cards', c.modules.filter(m => m.strand === k).map(card)))),
    h('section.finalbar', h('div', h('h2', 'Course final exam'), h('p', c.final.state === 'done' ? `Finished. Your grade: ${score(c.final.score)}` : c.final.open ? `${c.finalCount} questions from all ${c.modules.length} modules. You get one try.` : 'Your teacher will open this near the end of the course.')), (c.final.open || c.final.state === 'done') && h('a.primary', { href: '/final' }, c.final.state === 'done' ? 'See my final' : c.final.state === 'open' ? 'Keep going' : 'Start')),
  ] };
}

/** Everything the teacher has assigned, soonest first. */
function todo(c) {
  const list = c.assignments; if (!list.length) return null; const left = list.filter(a => a.status !== 'done'), done = list.filter(a => a.status === 'done').reverse();
  const row = a => h('li', { class: a.status }, h('a', { href: a.module === 'final' ? '/final' : `/m/${a.module}/${a.kind}` }, icon(a.status === 'done' ? 'check' : a.kind === 'final' ? 'test' : a.kind, { size: 24 }), h('span', h('strong', a.kind === 'final' ? 'Course final exam' : `${STEP[a.kind]}: ${a.title}`), a.note && a.status !== 'done' && h('small', a.note))), h('span.when', a.status === 'done' ? (a.late ? 'Done, late' : 'Done') : a.status === 'returned' ? 'Sent back. Fix and hand in again.' : a.status === 'missing' ? [h('b', 'Late. '), `Was due ${due(a.due)}. You can still do it.`] : `Due ${due(a.due)}`));
  return h('section.mywork', { id: 'todo' }, h('div.row.spread', h('h2', 'My assignments'), h('p.hint', left.length ? `${left.length} to do` : 'All done')), left.length ? h('ul', left.map(row)) : h('div.alldone', cast('andre'), h('p.lead', 'You finished everything your teacher assigned.')), done.length > 0 && h('details', h('summary', `Finished (${done.length})`), h('ul', done.map(row))));
}

export async function module({ params: [id, step], go }) {
  const m = await api('GET', `/modules/${id}`), w = m.work; step = STEPS.some(([k]) => k === step) ? step : nextStep(w) ?? 'video';
  const at = STEPS.findIndex(([k]) => k === step), after = STEPS[at + 1];
  const onward = after && h('a.primary.big', { href: `/m/${id}/${after[0]}` }, `Next: ${after[1]}`);
  const panel = {
    video: () => [h('h2', 'Watch'), h('p.lead', m.hook), videoPlayer(m, k => api('PUT', `/modules/${id}/progress`, { video: k }).then(() => { if (k >= 0.9 && !isDone(w, 'video')) { w.video = k; tick('video'); } }, () => {})), h('div.row', onward)],
    explore: () => [h('h2', 'Explore'), explore(m, { finished: w.explore, done: () => { if (!isDone(w, 'explore')) api('PUT', `/modules/${id}/progress`, { explore: true }).then(() => { w.explore = true; tick('explore'); }, x => toast(x.message, true)); } }), h('div.row', onward)],
    reading: () => [h('h2', 'Read'), reading(m), further(m), h('div.row', button(w.reading ? 'Next: Lab' : 'I finished reading', async () => { if (!w.reading) await api('PUT', `/modules/${id}/progress`, { reading: true }); go(`/m/${id}/lab`); }, { class: 'primary big' }))],
    lab: () => labPage(m, onward), quiz: () => gate(m, 'quiz', go), test: () => gate(m, 'test', go), exam: () => gate(m, 'exam', go),
  }[step]();
  const tabs = h('nav.steps', { 'aria-label': 'Lesson steps' }, STEPS.map(([k, name]) => h('a', { href: `/m/${id}/${k}`, 'data-step': k, class: isDone(w, k) ? 'done' : '', 'aria-current': k === step ? 'step' : null }, icon(isDone(w, k) ? 'check' : k, { size: 22 }), name, h('span.sr', isDone(w, k) ? ' (done)' : ''))));
  const tick = k => { const a = tabs.querySelector(`[data-step=${k}]`); a.classList.add('done'); a.querySelector('svg').replaceWith(icon('check', { size: 22 })); chime(); say('Step done'); };
  return { title: m.title, accent: m.strand, body: [h('header.lesson', h('a.backlink', { href: '/' }, icon('back', { size: 20 }), 'All modules'), h('h1', m.title), h('p', m.question), m.scope && h('p.scope', 'STEMscopes: ', m.scope.url ? h('a', { href: m.scope.url, target: '_blank', rel: 'noreferrer' }, m.scope.name || 'Open this scope') : m.scope.name)), tabs, m.due[step] && dueLine(m.due[step]), h('div.panel', panel), h('details.teks', h('summary', 'What Texas standards does this cover?'), h('ul', m.teks.map(t => h('li', h('strong', t), ' ', m.teksText[t])), ))] };
}

const dueLine = a => h('p.dueline', { class: a.status }, icon('clock', { size: 20 }), a.status === 'done' ? (a.late ? `Handed in late. It was due ${due(a.due)}.` : `Done on time. It was due ${due(a.due)}.`) : a.status === 'missing' ? `This was due ${due(a.due)}. You can still hand it in, and it will be marked late.` : a.status === 'returned' ? 'Your teacher sent this back. Fix it and hand it in again.' : `Due ${due(a.due)}.`, a.note && ` ${a.note}`);

/* ---- quiz, test and final ---- */
const RULES = { quiz: n => [`${n} questions. Try as many times as you like. Your best score counts.`, 'You see every answer explained when you hand it in.'], test: n => [`${n} questions. You get one try, so take your time.`, 'Your answers save as you go. If you close this page, you can come back and finish.'], exam: n => [`${n} questions on everything in this module. You get one try, so take your time.`, 'Look back at the reading, the words and your test before you start.', 'Your answers save as you go. If you close this page, you can come back and finish.'], final: c => [`${c.finalCount} questions from all ${c.modules.length} modules. You get one try.`, 'Your answers save as you go. If you close this page, you can come back and finish.'] };
function gate(m, kind, go) {
  const w = m.work[kind], name = STEP[kind], box = h('div'), run = () => player(box, m.id, kind, go);
  if (w.state === 'none' && waits(m.work, kind)) return [h('h2', name), h('p.lead', `Take the ${BEFORE[kind]} first. Then the ${name.toLowerCase()} opens.`), h('a.primary.big', { href: `/m/${m.id}/${BEFORE[kind]}` }, `Go to the ${BEFORE[kind]}`)];
  if (kind !== 'quiz' && w.state === 'done') { api('GET', `/attempts/${w.attempt}`).then(a => results(box, a, { kind, id: m.id, go, grade: w }), x => fill(box, h('p.error', x.message))); return [h('h2', name), box]; }
  fill(box, h('ul.rules', RULES[kind](m.counts[kind]).map(r => h('li', r))), w.tries > 0 && h('p', `Tries so far: ${w.tries}. Best score: `, h('strong', score(w.earned ?? w.score)), '.'), h('div.row', button(w.state === 'open' ? 'Keep going' : w.tries ? 'Try again' : `Start the ${name.toLowerCase()}`, run, { class: 'primary big' }), w.tries > 0 && button('See my last answers', async () => results(box, await api('GET', `/attempts/${w.attempt}`), { kind, id: m.id, go }))));
  return [h('h2', name), box];
}
export async function final({ go }) {
  const c = await api('GET', '/course'), box = h('div'), f = c.final;
  if (f.state === 'done') results(box, await api('GET', `/attempts/${f.attempt}`), { kind: 'final', id: 'final', go, grade: f });
  else if (!f.open && f.state !== 'open') fill(box, h('p.lead', 'Your teacher has not opened the course final exam yet.'), h('a.primary', { href: '/' }, 'Back to my modules'));
  else fill(box, h('ul.rules', RULES.final(c).map(r => h('li', r))), button(f.state === 'open' ? 'Keep going' : 'Start the course final exam', () => player(box, 'final', 'final', go), { class: 'primary big' }));
  return { title: 'Course final exam', body: [h('header.lesson', h('a.backlink', { href: '/' }, icon('back', { size: 20 }), 'All modules'), h('h1', 'Course final exam')), h('div.panel', box)] };
}

async function player(box, moduleId, kind, go) {
  const a = await api('POST', `/modules/${moduleId}/attempts`, { kind }); if (a.state === 'done') return results(box, a, { kind, id: moduleId, go });
  const answers = a.answers, N = a.questions.length, status = h('p.saved', { role: 'status' }), stage = h('div'), dots = h('ol.dots'); let at = Math.max(0, answers.findIndex(x => !x.length)), timer, dirty = false, saving = null, over = false;
  const save = async () => { clearTimeout(timer); if (!dirty || over) return; dirty = false; status.textContent = 'Saving'; try { await (saving = api('PUT', `/attempts/${a.id}`, { answers })); if (!dirty) status.textContent = 'Saved'; } catch (x) { if (x.status === 409) { over = true; status.textContent = 'This was handed in on another page.'; return; } dirty = true; status.textContent = 'Not saved yet. Trying again.'; timer = setTimeout(save, 4000); } };
  const changed = () => { dirty = true; clearTimeout(timer); timer = setTimeout(save, 350); drawDots(); };
  const leave = e => { if (dirty && box.isConnected) e.preventDefault(); }; addEventListener('beforeunload', leave);
  const move = n => { at = n; draw(); stage.querySelector('legend, h3')?.focus(); };
  const drawDots = () => fill(dots, a.questions.map((_, i) => h('li', h('button', { type: 'button', class: answers[i].length ? 'has' : '', 'aria-current': i === at ? 'true' : null, 'aria-label': `Question ${i + 1}${answers[i].length ? ', answered' : ', not answered'}`, onclick: () => move(i) }, i + 1))));
  const draw = () => {
    const q = a.questions[at], n = at, legend = h('legend', { tabIndex: -1 }, h('span.count', `Question ${n + 1} of ${N}`), h('span.stem', q.stem));
    let list;
    if (q.type === 'order') {
      const items = h('div.choices'), put = () => fill(items, q.choices.map((c, i) => { const p = answers[n].indexOf(i); return h('button.choice', { type: 'button', 'aria-pressed': String(p >= 0), onclick: () => { answers[n] = p >= 0 ? answers[n].filter(x => x !== i) : [...answers[n], i]; put(); items.children[i].focus(); changed(); say(p >= 0 ? 'Removed' : `Number ${answers[n].length}`); } }, h('span.box', p >= 0 ? p + 1 : ''), c); }));
      put(); list = [h('p.hint', 'Tap them in order, first to last. Tap again to take a number off.'), items];
    } else list = [q.type === 'multi' && h('p.hint', 'More than one answer is right.'), h('div.choices', q.choices.map((c, i) => h('label.choice', h('input', { type: q.type === 'mc' ? 'radio' : 'checkbox', name: `q${n}`, checked: answers[n].includes(i), onchange: e => { answers[n] = q.type === 'mc' ? [i] : e.target.checked ? [...answers[n], i] : answers[n].filter(x => x !== i); changed(); } }), h('span', c))))];
    const table = q.table && dataTable(q.table);
    fill(stage, h('fieldset.question', legend, table, list), h('div.row.spread', h('button', { type: 'button', disabled: n === 0, onclick: () => move(n - 1) }, icon('back', { size: 20 }), 'Back'), readAloud(() => [q.stem, ...q.choices]), n < N - 1 ? h('button.primary', { type: 'button', onclick: () => move(n + 1) }, 'Next', icon('next', { size: 20 })) : button('Hand in', hand, { class: 'primary' })));
    drawDots();
  };
  const hand = async () => {
    const blank = answers.map((x, i) => (x.length ? 0 : i + 1)).filter(Boolean);
    const incompleteOrder = a.questions.map((q, i) => (q.type === 'order' && answers[i].length && answers[i].length < q.choices.length ? i + 1 : 0)).filter(Boolean), left = [...blank, ...incompleteOrder].sort((x, y) => x - y);
    const ok = await ask({ title: left.length ? 'Some questions are not finished' : 'Ready to hand it in?', body: h('p', left.length ? `Not finished: ${left.join(', ')}. You can go back, or hand it in as it is.` : kind === 'quiz' ? 'You will see your score and every answer explained.' : 'You cannot change your answers after this.'), yes: 'Hand in' }); if (!ok) return;
    clearTimeout(timer); await saving?.catch?.(() => {}); const r = await api('POST', `/attempts/${a.id}/submit`, { answers }); over = true; dirty = false; removeEventListener('beforeunload', leave); chime(r.points / r.max >= 0.7 ? [72, 76, 79, 84] : [72, 76]); results(box, r, { kind, id: moduleId, go, fresh: true });
  };
  fill(box, h('div.player', h('div.row.spread', h('nav', { 'aria-label': 'Questions' }, dots), button('Hand in', hand)), status, stage)); draw(); scrollTo(0, Math.max(0, box.getBoundingClientRect().top + scrollY - 90)); stage.querySelector('legend')?.focus({ preventScroll: true });
}
function results(box, r, { kind, id, go, fresh, grade }) {
  const pct = Math.round(r.points / r.max * 100), pts = n => String(n).replace(/\.0$/, '');
  const head = h('div.result', { tabIndex: -1 }, h('p.bigscore', `${pct}%`), h('div', h('h3', `${pts(r.points)} of ${r.max} points`), h('p', kind === 'quiz' ? (pct >= 80 ? 'You are ready for the test.' : 'Read the explanations below, look back at the lesson, and try again. Your best score counts.') : r.reviewed ? 'Look over each answer.' : 'Your score is saved. Your teacher will show the answers when the whole class has finished.'), grade?.override && h('p', `Your teacher set this grade to ${score(grade.score)}. Note: ${grade.override.note}`)));
  if (pct >= 80 && fresh) head.append(cast('andre'));
  fill(box, head, h('div.row', kind === 'quiz' && [[h('a', { href: `/m/${id}/test`, class: pct >= 80 ? 'primary' : 'button' }, 'Go to the test')], [button('Try the quiz again', () => player(box, id, 'quiz', go), { class: pct >= 80 ? '' : 'primary' })]][pct >= 80 ? 'slice' : 'reverse'](), kind === 'test' && h('a.primary', { href: `/m/${id}/exam` }, 'Go to the final test'), id !== 'final' && h('a.button', { href: `/m/${id}/reading` }, 'Look back at the reading'), kind !== 'quiz' && h('a.button', { href: '/' }, 'All modules')), r.reviewed && answerKey(r.questions, r.answers));
  if (fresh) { document.querySelector('.dueline')?.remove(); scrollTo(0, 0); head.focus(); }
}

/* ---- lab ---- */
function labPage(m, onward) {
  const L = m.lab, work = m.labWork, locked = ['submitted', 'scored'].includes(work?.state), d = work?.data ?? { table: [], claim: '', evidence: '', reasoning: '' }, status = h('p.saved', { role: 'status' }); let timer, dirty = false;
  const collect = () => ({ table: rows.map(r => r.map(i => i.value)), claim: T.claim.value, evidence: T.evidence.value, reasoning: T.reasoning.value });
  const save = async () => { clearTimeout(timer); if (!dirty) return; dirty = false; status.textContent = 'Saving'; try { await api('PUT', `/modules/${m.id}/lab`, { data: collect() }); if (!dirty) status.textContent = 'Saved'; } catch (x) { status.textContent = x.offline ? 'Not saved yet. Trying again.' : x.message; if (x.offline) { dirty = true; timer = setTimeout(save, 4000); } } };
  const typed = () => { dirty = true; clearTimeout(timer); timer = setTimeout(save, 900); };
  const head = r => (Array.isArray(r) ? r[0] : r);
  const rows = L.table.rows.map((r, y) => L.table.cols.slice(1).map((c, x) => h('input', { value: d.table[y]?.[x] ?? '', readOnly: locked, maxLength: 300, 'aria-label': `${head(r)}: ${c}`, oninput: typed })));
  const T = {}; const area = (k, label, hint) => h('div.field', h('label', { htmlFor: `lab-${k}` }, label), h('p.hint', hint), (T[k] = h('textarea', { id: `lab-${k}`, rows: 3, value: d[k], readOnly: locked, maxLength: 3000, oninput: typed })));
  addEventListener('beforeunload', e => { if (dirty && status.isConnected) e.preventDefault(); });
  const state = { submitted: ['Handed in', 'Your teacher will score this lab.'], scored: ['Scored', work?.feedback || 'Your teacher scored this lab.'], returned: ['Your teacher sent this back', work?.feedback] }[work?.state];
  return [h('div.row.spread', h('h2', `Lab: ${L.title}`), h('button.quiet', { type: 'button', onclick: () => print() }, icon('print', { size: 20 }), 'Print')),
    state && h('div.notice', { class: work.state }, h('h3', state[0]), h('p', state[1]), work.rubric && rubricTable(m.rubric, work.rubric)),
    labGuide(m, L),
    h('section.work', h('h3', 'My data'), h('p.hint', 'Write numbers with their units.'), h('div.scroll', h('table.data.entry', h('thead', h('tr', L.table.cols.map(c => h('th', { scope: 'col' }, c)))), h('tbody', L.table.rows.map((r, y) => h('tr', h('th', { scope: 'row' }, head(r)), rows[y].map(i => h('td', i))))))),
      h('h3', 'My conclusion'), h('p.lead', L.claimPrompt), area('claim', 'Claim', 'Answer the question in one sentence.'), area('evidence', 'Evidence', 'Which numbers or observations from your table show it?'), area('reasoning', 'Reasoning', 'Why does that evidence make sense? Use science words.'), !work?.rubric && h('details', h('summary', 'See how this lab is scored'), rubricTable(m.rubric))),
    status, h('div.row', !locked && button('Hand in my lab', async () => { clearTimeout(timer); dirty = false; await api('PUT', `/modules/${m.id}/lab`, { data: collect(), submit: true }); chime(); toast('Lab handed in'); dispatchEvent(new Event('redraw')); }, { class: 'primary big' }), locked && onward)];
}

export async function grades() {
  const c = await api('GET', '/course'), cell = (x, m, k) => h('td.num', x.override && h('span', { title: x.override.note }, '* '), x.score != null ? score(x.score) : k === 'lab' && x.state === 'submitted' ? 'With teacher' : k === 'lab' && x.state === 'returned' ? 'Sent back' : '–');
  const changed = [...c.modules.flatMap(m => ['quiz', 'lab', 'test', 'exam'].filter(k => m[k].override).map(k => `${m.title}, ${STEP[k].toLowerCase()}: ${m[k].override.note}`)), c.final.override && `Course final exam: ${c.final.override.note}`].filter(Boolean);
  return { title: 'My grades', body: [h('h1', 'My grades'), h('div.result', h('p.bigscore', score(c.grade)), h('div', h('h2', 'Course grade so far'), h('p', `Each module: quiz ${c.weights.quiz}%, lab ${c.weights.lab}%, test ${c.weights.test}%, final test ${c.weights.exam}%. The course final exam is ${c.finalWeight}% of the course. Work you have not done yet is left out.`))),
    h('div.scroll', h('table.data.grades', h('thead', h('tr', ['Module', 'Quiz', 'Lab', 'Test', 'Final test', 'Grade'].map((t, i) => h('th', { scope: 'col', class: i ? 'num' : '' }, t)))), h('tbody', c.modules.map((m, i) => h('tr', h('th', { scope: 'row' }, m.open ? h('a', { href: `/m/${m.id}` }, `${i + 1}. ${m.title}`) : `${i + 1}. ${m.title}`), cell(m.quiz), cell(m.lab, m, 'lab'), cell(m.test), cell(m.exam), h('td.num', h('strong', score(m.grade))))), h('tr', h('th', { scope: 'row' }, 'Course final exam'), h('td'), h('td'), h('td'), h('td'), h('td.num', h('strong', score(c.final.score))))))),
    changed.length > 0 && h('div', h('h2', '* Changed by your teacher'), h('ul', changed.map(t => h('li', t))))] };
}
