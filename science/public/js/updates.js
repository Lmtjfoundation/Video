// Student updates: the bell, and questions the teacher puts to the whole class.
import { api, cast, chime, due, fill, h, icon, listOf, say, toast } from './ui.js';

const NOUN = { video: 'video', explore: 'activity', reading: 'reading', lab: 'lab', quiz: 'quiz', test: 'test', exam: 'final test' };
const text = n => { const parts = listOf((n.kinds ?? []).map(k => NOUN[k])), what = n.module === 'final' ? 'the course final exam' : `${parts} for ${n.title}`; return {
  assigned: () => [`New work: ${what}`, `Due ${due(n.due)}.${n.note ? ` ${n.note}` : ''}`], moved: () => [`New due date: ${what}`, `Now due ${due(n.due)}.${n.note ? ` ${n.note}` : ''}`], removed: () => [`No longer assigned: ${what}`, 'You do not have to do this now.'],
  scored: () => [`Your lab was scored: ${n.title}`, 'Open it to see your points and any note.'], returned: () => [`Your lab was sent back: ${n.title}`, 'Read the note, fix it, and hand it in again.'], answers: () => [`${n.kind === 'exam' ? 'Final test' : n.kind === 'final' ? 'Exam' : 'Test'} answers are ready: ${n.title}`, 'Look over what you got right and what to review.'],
  reopened: () => [`You can take ${n.kind === 'exam' ? 'the final test' : n.kind === 'final' ? 'this' : 'the test'} again: ${n.title}`, 'Your teacher opened a new try.'], grade: () => [`Your teacher changed a grade: ${n.title}`, 'See the note on your grades page.'] }[n.type]?.() ?? [n.title, '']; };
const href = n => (n.type === 'grade' ? '/grades' : n.type === 'removed' ? '/' : n.module === 'final' ? '/final' : n.type === 'scored' || n.type === 'returned' ? `/m/${n.module}/lab` : n.type === 'answers' || n.type === 'reopened' ? `/m/${n.module}/${n.kind ?? 'test'}` : `/m/${n.module}/${n.kinds?.[0] ?? ''}`);

let timer, state = { notices: [], unread: 0, live: null }, newest = null, put = null, key = '';
export const bell = h('button.quiet.iconic.bell', { type: 'button', 'aria-haspopup': 'dialog', onclick: () => open() });
const badge = () => { bell.setAttribute('aria-label', state.unread ? `Updates, ${state.unread} new` : 'Updates'); fill(bell, icon('bell'), state.unread > 0 && h('span.badge', state.unread)); };
function open() {
  const list = state.notices, d = h('dialog.updates', { 'aria-label': 'Updates', onclose: () => d.remove(), onclick: e => { if (e.target === d || e.target.closest('a')) d.close(); } }, h('div', h('div.row.spread', h('h2', 'Updates'), h('button', { type: 'button', onclick: () => d.close() }, 'Close')), list.length ? h('ul', list.map(n => { const [a, b] = text(n); return h('li', { class: n.seen ? '' : 'new' }, h('a', { href: href(n) }, h('strong', a), h('span', b), h('small', new Date(n.at).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })))); })) : h('p', 'Nothing yet. New work, due dates and notes from your teacher show up here.')));
  document.body.append(d); d.showModal(); if (state.unread) api('POST', '/updates/seen', { upTo: list[0].id }).then(() => { state.unread = 0; list.forEach(n => (n.seen = true)); badge(); }, () => {});
}
const card = h('section.live', { hidden: true, 'aria-label': 'Question from your teacher' });
function live() {
  const l = state.live, busy = !!document.querySelector('.player'); if (!card.isConnected) document.body.append(card);
  const k = l && !busy ? `${l.id}|${l.round}|${l.state}|${l.mine}` : ''; if (k === key) return; const isNew = l && !busy && key.split('|').slice(0, 2).join() !== `${l.id},${l.round}`; key = k; if (!k || put === `${l.id}|shown`) { card.hidden = true; return; }
  const over = l.state === 'shown', bs = l.choices.map((c, i) => h('button.choice', { type: 'button', disabled: over, 'aria-pressed': String(l.mine === i), class: over ? (i === l.correct ? 'right' : l.mine === i ? 'wrong' : '') : '', onclick: async () => { try { state.live = (await api('PUT', `/live/${l.id}`, { choice: i, round: l.round })).live; live(); card.querySelectorAll('.choice')[i]?.focus(); say('Answer sent'); } catch (x) { toast(x.message, true); tick(); } } }, h('b', 'ABC'[i]), c));
  fill(card, h('div', h('p.count', over ? 'Here is the answer' : l.round > 1 ? 'Vote again after you talk' : 'Your teacher is asking'), h('h2', l.stem), h('div.choices', bs), h('p', { role: 'status' }, over ? l.why : l.mine != null ? 'Your answer is in. You can change it until your teacher shows the answer.' : 'This is not graded. Pick what you think.'), over && h('button', { type: 'button', onclick: () => { put = `${l.id}|shown`; key = ''; live(); } }, 'Close')), cast(over ? 'andre' : 'mei')); card.hidden = false;
  if (isNew) { chime([79, 84]); say(`Question from your teacher: ${l.stem}`); }
}
async function tick() {
  clearTimeout(timer); if (!document.hidden) try {
    const r = await api('GET', '/updates'), top = r.notices[0]?.id ?? 0, fresh = newest != null && top > newest ? r.notices.filter(n => n.id > newest && !n.seen) : []; state = r; newest = top; badge(); live();
    if (fresh.length && !document.querySelector('.player')) { chime([72, 79]); toast(text(fresh[0])[0]); if (location.pathname === '/' && !document.querySelector('dialog')) dispatchEvent(new Event('redraw')); }
  } catch (x) { if (x.status === 401 || x.status === 403) return stop(); }
  timer = setTimeout(tick, 5000);
}
export function start() { stop(); newest = null; put = null; badge(); tick(); }
export function stop() { clearTimeout(timer); timer = null; key = ''; state = { notices: [], unread: 0, live: null }; card.hidden = true; }
document.addEventListener('visibilitychange', () => { if (!document.hidden && timer) tick(); });
