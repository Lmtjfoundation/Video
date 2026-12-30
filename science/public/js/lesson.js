// The parts of a lesson that students and teachers both see.
import { bold, cast, dataTable, h, icon, picture, readAloud } from './ui.js';

export function videoPlayer(m, onProgress) {
  const v = h('video', { controls: true, preload: 'metadata', poster: `/media/${m.id}.jpg`, src: `/media/${m.id}.mp4`, playsInline: true, 'aria-label': `Video: ${m.title}` }, h('track', { kind: 'captions', src: `/media/${m.id}.vtt`, srclang: 'en', label: 'English', default: true }));
  if (onProgress) { // counts the parts that were really played, so skipping ahead does not finish the video
    let sent = 0; const report = force => { let s = 0; for (let i = 0; i < v.played.length; i++) s += v.played.end(i) - v.played.start(i); const k = v.duration ? Math.min(1, s / v.duration) : 0; if (k - sent >= 0.1 || (force && k > sent)) { sent = k; onProgress(k); } };
    v.addEventListener('timeupdate', () => report(false)); v.addEventListener('pause', () => report(true)); v.addEventListener('ended', () => report(true));
  }
  const frame = h('div.video', v);
  if (onProgress && m.checks) { // two quick questions, asked when the video first reaches them; never graded
    const asked = new Set(); let last = 0;
    v.addEventListener('timeupdate', () => { const t = v.currentTime, i = m.pauses.findIndex((p, n) => !asked.has(n) && last < p && t >= p && t - last < 1.5); last = t; if (i < 0) return; asked.add(i); v.pause(); if (document.fullscreenElement) document.exitFullscreen(); frame.append(think(m.checks[i], () => v.play())); });
  }
  return h('div', frame, h('details', h('summary', 'Read the words in this video'), m.transcript.map(p => h('p', p))));
}

function think(q, onward) {
  const why = h('p.why', { role: 'status' }), box = h('div.think', { role: 'group', 'aria-label': 'Stop and think' }), go = h('button.primary', { type: 'button', onclick: () => { box.remove(); onward(); } }, 'Skip and keep watching');
  const bs = q.choices.map((c, i) => h('button.choice', { type: 'button', onclick: () => { bs.forEach((b, n) => { b.disabled = true; if (n === q.correct) b.classList.add('right'); }); if (i !== q.correct) bs[i].classList.add('wrong'); why.textContent = `${i === q.correct ? 'Yes.' : 'Not quite.'} ${q.why}`; go.textContent = 'Keep watching'; go.focus(); } }, c));
  box.append(h('div', h('p.count', 'Stop and think'), h('h3', q.stem), h('div.choices', bs), why, go), cast('mei')); setTimeout(() => bs[0].focus(), 50); return box;
}
export function reading(m) {
  return h('div.reading', m.reading.map(s => {
    const paras = s.p.map(t => h('p', bold(t)));
    return h('section', h('figure', h('img', { src: `/media/${m.id}-${s.fig}.jpg`, alt: '', loading: 'lazy', width: 1280, height: 720 }), h('figcaption', s.cap)), h('div.words', h('h3', s.h), paras, readAloud(() => paras)));
  }), h('section.vocab', h('h3', 'Science words'), h('dl', m.vocab.map(([w, d]) => h('div', h('dt', w), h('dd', d))))));
}

/** Go further: a model to judge, a design challenge, a scientist, a career, a big idea and a class talk. */
export function further(m) {
  const g = m.more, part = (title, key, ...body) => h('section', h('h3', title), body, h('p.code', `TEKS ${g.codes[key].join(', ')}`)), list = (tag, items) => h(tag, items.map(i => h('li', i)));
  return h('section.further', h('h2', 'Go further'), h('div.furthergrid',
    part('Ask your own question', 'ask', h('p', g.ask)),
    part(`Use a model: ${g.model.name}`, 'model', h('p', g.model.text), h('p', h('strong', 'What it cannot show: '), g.model.limit)),
    part(`Design challenge: ${g.build.title}`, 'build', h('p', g.build.goal), h('h4', 'You need'), list('ul', g.build.need), h('h4', 'Judge your design'), list('ul', g.build.criteria), h('p', 'Test it, change one thing, and test it again.')),
    part('Talk about it', 'talk', h('p', g.talk)), part('The big idea', 'theme', h('p', g.theme[1])),
    part(`Meet a scientist: ${g.person.name}`, 'person', h('p', g.person.text)), part(`A job in science: ${g.job.name}`, 'job', h('p', g.job.text), h('p', 'Ask a librarian or an adult to help you find out more about this job.'))));
}

export function labGuide(m, lab, rubric) {
  const list = (title, items, tag = 'ul', cls = '') => h('section', { class: cls }, h('h3', title), h(tag, items.map(i => h('li', i))));
  return h('div.guide', h('p.lead', lab.question), h('p.hint', `About ${lab.minutes} minutes. Work with a partner or a small group.`), list('Stay safe', lab.safety, 'ul', 'safety'), list('You need', lab.materials), list('What to do', lab.steps, 'ol'));
}
export const rubricTable = (rubric, got) => h('div.scroll', h('table.data', h('caption', 'How the lab is scored (0 to 4 points each)'), h('tbody', rubric.map(([k, name, text]) => h('tr', h('th', { scope: 'row' }, name), h('td', text), got && h('td.num', `${got[k]} of 4`))))));

/** Questions with the right answers marked. `mine` is what the student chose. */
export function answerKey(questions, answers) {
  return h('ol.key', questions.map((q, n) => {
    const mine = answers?.[n] ?? [], mark = q.mark;
    const line = (c, i, label) => { const right = q.correct.includes(i), chose = mine.includes(i); return h('li', { class: `${right ? 'right' : ''} ${chose && !right ? 'wrong' : ''}` }, right ? icon('check', { size: 20, label: 'Right answer:' }) : chose ? icon('cross', { size: 20, label: 'Not right:' }) : h('span.gap'), h('span', q.choices[i]), chose && h('em', label ?? 'Your answer')); };
    return h('li', h('p.stem', q.stem, answers && h('span.points', { class: mark === 1 ? 'full' : mark ? 'half' : 'zero' }, mark === 1 ? '1 point' : mark ? 'Half a point' : '0 points')), q.table && dataTable(q.table),
      q.type === 'order'
        ? h('div.orders', answers && h('div', h('h4', 'Your order'), mine.length ? h('ol', mine.map((i, at) => h('li', { class: q.correct[at] === i ? 'right' : 'wrong' }, q.choices[i]))) : h('p', 'No answer')), h('div', h('h4', 'Right order'), h('ol', q.correct.map(i => h('li', { class: 'right' }, q.choices[i])))))
        : h('ul.choices', q.choices.map((c, i) => line(c, i)), answers && !mine.length && h('li', h('span.gap'), h('em', 'No answer'))),
      h('p.why', h('strong', 'Why: '), q.why), h('p.code', `TEKS ${q.teks}`));
  }));
}
export const secretOnCard = (kind, secret) => (kind === 'pictures' ? h('span.pics', secret.split('-').map(p => h('span', picture(p, 34), h('small', p)))) : h('strong.secret', secret));
