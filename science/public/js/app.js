import { act, api, chime, fill, h, icon, onSignedOut, picture, say, sound, stopReading } from './ui.js';
import { studentCurriculum } from './curriculum.js';
import * as updates from './updates.js';
import * as S from './student.js';
import * as T from './teacher.js';

const root = document.getElementById('app'); let me = { role: null };
const ROUTES = {
  student: [[/^\/$/, S.home], [/^\/m\/(m\d\d)(?:\/(\w+))?$/, S.module], [/^\/final$/, S.final], [/^\/grades$/, S.grades], [/^\/curriculum$/, studentCurriculum]],
  teacher: [[/^\/$/, T.classes], [/^\/class\/(\d+)(?:\/(\w+))?$/, T.classPage], [/^\/student\/(\d+)$/, T.studentPage], [/^\/student\/(\d+)\/work\/(\d+)$/, T.work], [/^\/student\/(\d+)\/lab\/(m\d\d)$/, T.scoreLab], [/^\/lessons(?:\/(\w+))?$/, T.lessons], [/^\/lessons\/(\w+)\/(m\d\d|final)$/, T.lesson], [/^\/account$/, T.account]],
};
const go = path => { history.pushState(null, '', path); return draw(true); };
let turn = 0;
async function draw(moved) {
  const mine = ++turn; stopReading(); document.body.classList.remove('cards-open');
  if (!me.role) return signIn();
  const path = location.pathname, hit = ROUTES[me.role].map(([re, page]) => [re.exec(path), page]).find(([m]) => m), main = shell();
  let page; try { page = hit ? await hit[1]({ params: hit[0].slice(1), go }) : { title: 'Not found', body: [h('h1', 'That page was not found'), h('a.primary', { href: '/' }, 'Go to the start')] }; }
  catch (x) { if (!me.role) return; page = { title: 'Problem', body: [h('h1', 'This page did not load'), h('p', x.message), h('button.primary', { type: 'button', onclick: () => draw() }, 'Try again')] }; }
  if (mine !== turn) return;
  document.title = `${page.title} | Lone Star Science`; main.className = `${page.wide ? 'wide' : ''} ${page.accent ?? ''}`; fill(main, page.body);
  if (moved) { const to = location.hash && document.getElementById(location.hash.slice(1)); if (to) to.scrollIntoView(); else scrollTo(0, 0); const head = main.querySelector('h1'); if (head) { head.tabIndex = -1; head.focus({ preventScroll: true }); } say(page.title); }
}
const brand = () => h('a.brand', { href: '/' }, h('img', { src: '/icon.svg', alt: '', width: 34, height: 34 }), 'Lone Star Science');
function shell() {
  const old = document.getElementById('main'); if (old && root.dataset.role === me.role) { root.querySelectorAll('.top nav a').forEach(a => (a.getAttribute('href') === location.pathname ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'))); return old; }
  if (me.role === 'student') updates.start(); else updates.stop();
  const main = h('main', { id: 'main' }), snd = h('button.quiet.iconic', { type: 'button', onclick: () => { sound.on = !sound.on; label(); chime(); } }), label = () => { snd.setAttribute('aria-label', sound.on ? 'Turn sounds off' : 'Turn sounds on'); fill(snd, icon(sound.on ? 'sound' : 'mute')); }; label();
  const links = me.role === 'student' ? [['/', 'My science'], ['/grades', 'My grades'], ['/curriculum', 'What we learn']] : [['/', 'My classes'], ['/lessons', 'Lessons'], ['/account', 'Account']];
  root.dataset.role = me.role;
  fill(root, h('header.top', brand(), h('nav', { 'aria-label': 'Main' }, links.map(([href, t]) => h('a', { href, 'aria-current': href === location.pathname ? 'page' : null }, t))), h('div.who', h('span', me.name), me.role === 'student' && [updates.bell, snd], h('button.quiet', { type: 'button', onclick: act(async () => { await api('POST', '/logout'); leave(); }) }, 'Sign out'))), main, h('footer', me.role === 'teacher' ? 'Original lessons written to the Texas science TEKS (19 TAC Chapter 112). Not endorsed by the Texas Education Agency or STEMscopes. Review each lesson before you use it.' : 'Lone Star Science'));
  return main;
}
function leave(message) { me = { ...me, role: null }; history.replaceState(null, '', '/'); signIn(message); }

function signIn(message, mode = 'student') {
  updates.stop();
  delete root.dataset.role; document.title = 'Sign in | Lone Star Science';
  const q = new URLSearchParams(location.search), error = h('p.error', { role: 'alert', hidden: !message }, message ?? ''), fail = x => { error.textContent = x.message; error.hidden = false; };
  const field = (id, label, props = {}, hint) => h('div.field', h('label', { htmlFor: id }, label), hint && h('p.hint', hint), h('input', { id, required: true, autocapitalize: 'none', spellcheck: false, ...props })), val = id => document.getElementById(id).value;
  const enter = async r => { me = { ...me, ...r }; await draw(true); };
  let form;
  if (mode === 'student') {
    let pics = localStorage.getItem('pics') === '1', chosen = []; const slot = h('div'), choose = () => {
      if (!pics) return fill(slot, field('secret', 'Password', { type: 'password', autocomplete: 'current-password' }), swap);
      fill(slot, h('fieldset.pin', h('legend', 'Tap your 4 pictures in order'), h('div.slots', { 'aria-live': 'polite', 'aria-label': `${chosen.length} of 4 chosen` }, [0, 1, 2, 3].map(i => h('span', chosen[i] ? '●' : ''))), h('div.pinpad', (me.pictures ?? []).map(p => h('button', { type: 'button', 'aria-label': p, onclick: () => { if (chosen.length < 4) { chosen.push(p); const at = me.pictures.indexOf(p); choose(); slot.querySelectorAll('.pinpad button')[at].focus(); } } }, picture(p, 44)))), h('button.quiet', { type: 'button', onclick: () => { chosen = []; choose(); } }, 'Start over')), swap);
    };
    const swap = h('button.quiet', { type: 'button', onclick: () => { pics = !pics; chosen = []; swap.textContent = pics ? 'My password is words' : 'My password is pictures'; choose(); } }, pics ? 'My password is words' : 'My password is pictures');
    form = h('form', { onsubmit: e => { e.preventDefault(); act(async () => { try { const classCode = val('code'), r = await api('POST', '/login', { role: 'student', classCode, username: val('user'), secret: pics ? chosen.join('-') : val('secret') }); localStorage.setItem('code', classCode.trim().toUpperCase()); localStorage.setItem('pics', pics ? '1' : '0'); await enter(r); } catch (x) { chosen = []; if (pics) choose(); fail(x); } })({ currentTarget: e.submitter }); } },
      h('h1', 'Student sign in'), field('code', 'Class code', { value: q.get('code') ?? localStorage.getItem('code') ?? '', autocomplete: 'off', class: 'caps', maxLength: 12 }, 'It is on your login card.'), field('user', 'Username', { autocomplete: 'username' }), slot, error, h('button.primary.big', { type: 'submit' }, 'Sign in')); choose();
  } else if (mode === 'teacher') form = h('form', { onsubmit: e => { e.preventDefault(); act(async () => { try { await enter(await api('POST', '/login', { role: 'teacher', username: val('user'), secret: val('secret') })); } catch (x) { fail(x); } })({ currentTarget: e.submitter }); } }, h('h1', 'Teacher sign in'), field('user', 'Username', { autocomplete: 'username' }), field('secret', 'Password', { type: 'password', autocomplete: 'current-password' }), error, h('button.primary.big', { type: 'submit' }, 'Sign in'), h('button.quiet', { type: 'button', onclick: () => signIn(null, 'new') }, 'Create a teacher account'));
  else form = h('form', { onsubmit: e => { e.preventDefault(); act(async () => { try { await enter(await api('POST', '/signup', { setupCode: val('setup'), name: val('name'), username: val('user'), password: val('secret') })); } catch (x) { fail(x); } })({ currentTarget: e.submitter }); } }, h('h1', 'Create a teacher account'), field('setup', 'Setup code', { autocomplete: 'off' }, 'The person who runs this site has it.'), field('name', 'Your name, as students see it', { autocomplete: 'name', autocapitalize: 'words' }), field('user', 'Username', { autocomplete: 'username' }), field('secret', 'Password (10 or more characters)', { type: 'password', autocomplete: 'new-password', minLength: 10 }), error, h('button.primary.big', { type: 'submit' }, 'Create account'));
  fill(root, h('div.signin', h('div.art', { 'aria-hidden': 'true' }, ['m08-5', 'm02-3', 'm11-3', 'm05-4', 'm06-5', 'm12-2'].map(f => h('img', { src: `/media/grade4/${f}.jpg`, alt: '' }))), h('main', { id: 'main' }, h('div.brand', h('img', { src: '/icon.svg', alt: '', width: 44, height: 44 }), 'Lone Star Science'), form, h('p.swap', mode === 'student' ? h('button.quiet', { type: 'button', onclick: () => signIn(null, 'teacher') }, 'I am a teacher') : h('button.quiet', { type: 'button', onclick: () => signIn() }, 'I am a student')))));
}
document.addEventListener('click', e => { // links inside the app do not reload the page
  const a = e.target.closest?.('a[href^="/"]'); if (!a || a.hasAttribute('download') || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target) return; e.preventDefault(); go(a.getAttribute('href'));
});
addEventListener('popstate', () => draw(true)); addEventListener('redraw', () => draw());
onSignedOut(() => { if (me.role) leave('You were signed out. Sign in again. Your saved work is safe.'); });
api('GET', '/me').then(r => { me = r; draw(); }, x => fill(root, h('main', { id: 'main' }, h('h1', 'Lone Star Science'), h('p', x.message), h('button.primary', { type: 'button', onclick: () => location.reload() }, 'Try again'))));
