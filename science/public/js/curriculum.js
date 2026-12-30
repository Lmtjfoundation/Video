// The curriculum: each Texas standard in its official words, and exactly where the course teaches and checks it.
import { api, h, icon, STEP } from './ui.js';
import { ACTIVITIES } from './explore.js';

export function curriculumPage(c, { edit } = {}) {
  const n = c.modules.reduce((a, m) => a + m.standards.length, 0), sum = o => Object.values(o).reduce((a, b) => a + b, 0);
  const row = (kind, ...what) => h('li', icon(kind, { size: 22 }), h('div', h('strong', STEP[kind]), what));
  const mod = m => { const i = c.modules.indexOf(m) + 1, s = c.scopes[m.id]; return h('article.unit', { id: `c-${m.id}` }, h('img', { src: `/media/${m.id}-1.jpg`, alt: '', loading: 'lazy' }), h('div',
    h('h3', edit ? h('a', { href: `/lessons/${m.id}` }, `${i}. ${m.title}`) : h('a', { href: `/m/${m.id}` }, `${i}. ${m.title}`)), h('p.lead', m.question),
    h('dl.official', m.standards.map(t => [h('dt', `TEKS ${t.code}`), h('dd', t.text)])),
    h('details', { open: !!edit }, h('summary', 'How it is taught and checked'), h('ul.how', row('video', ' a lesson video with two stop-and-think questions'), row('explore', ` ${ACTIVITIES[m.id].intro}`), row('reading', ` ${m.reading.join('; ')}`), row('lab', ` ${m.lab.title}. ${m.lab.question}`, edit && h('small', m.lab.practices.map(([k, t]) => `${k} ${t}`).join('; '))), row('quiz', ` ${sum(m.quiz)} questions`, edit && h('small', Object.entries(m.quiz).map(([k, v]) => `${k}: ${v}`).join(', '))), row('test', ` ${sum(m.test)} questions, and ${sum(m.final)} on the final exam`, edit && h('small', Object.entries(m.test).map(([k, v]) => `${k}: ${v}`).join(', ')))), h('p', h('strong', 'Science words: '), m.words.join(', '))),
    (s || edit) && h('div.scopeline', h('strong', 'STEMscopes: '), s ? (s.url ? h('a', { href: s.url, target: '_blank', rel: 'noreferrer' }, s.name || 'Open this scope') : s.name) : h('span.hint', 'no scope linked yet'), edit && h('button', { type: 'button', onclick: () => edit(m, s) }, s ? 'Change' : 'Link a scope')))); };
  return h('div.curriculum', h('p.lead', `This course teaches the ${n} Grade 4 science content standards in the TEKS. Every module, quiz question and test question is tied to one of them.`),
    edit && h('div.notice', h('h3', 'Working with STEMscopes'), h('p', 'STEMscopes is a licensed program, so its lessons are not copied into this app. The lessons here are original and teach the same Texas standards. For each module you can link the matching scope from your own STEMscopes account, and students will see the link inside the module.'), h('p.hint', 'The words after each TEKS number are the official text of 19 Texas Administrative Code §112.6. Each quiz, test and final question is tagged to one of them.')),
    Object.entries(c.strands).map(([k, name]) => h('section.strand', { class: k }, h('h2', name), c.modules.filter(m => m.strand === k).map(mod))));
}
export const studentCurriculum = async () => ({ title: 'Curriculum', body: [h('h1', 'What we learn'), curriculumPage(await api('GET', '/curriculum'))] });
