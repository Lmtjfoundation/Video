// Explore: one hands-on activity for each module. Each is a simple model with missions. Nothing here is graded.
import * as S from './stage.js';
import { button, chime, fill, h, icon, say } from './ui.js';
const { W, H } = S, BOOKS = { grade3: () => import('./explore/grade3.js'), grade4: () => import('./explore/grade4.js'), grade5: () => import('./explore/grade5.js') }, courseIn = m => m.media.split('/').at(-2);
/** The activities of one course, loaded only when they are needed. */
export const activities = async m => (await BOOKS[courseIn(m)]()).ACTIVITIES;
const quiet = matchMedia('(prefers-reduced-motion: reduce)');

export function explore(m, options) {
  const box = h('div', h('p.hint', 'Getting the activity ready.')); activities(m).then(a => fill(box, make(a[m.id], m, options)), () => fill(box, h('p.error', 'The activity did not load. Check your connection and open this step again.'))); return box;
}
function make(spec, m, { done, finished } = {}) {
  const got = new Set(), stage = h('div.ex-stage'), controls = h('div.ex-controls'), asks = h('div.ex-asks'), note = h('p.ex-note', { role: 'status' }), list = h('ol.missions');
  let ctx, canvas, alive = true;
  const missions = () => fill(list, spec.missions.map((t, i) => h('li', { class: got.has(i) ? 'done' : '' }, h('span.tick', got.has(i) ? icon('check', { size: 18, label: 'Done:' }) : i + 1), t)));
  const x = {
    say: (t, tone = '') => { note.className = 'ex-note ' + tone; note.textContent = t; },
    ok(i, msg) { if (msg) x.say(msg, 'good'); if (got.has(i)) return; got.add(i); missions(); if (got.size === spec.missions.length) { chime([72, 76, 79, 84]); say('All missions done'); done?.(); } else chime([76, 81]); },
    has: i => got.has(i),
    canvas(draw, label) {
      canvas = h('canvas', { role: 'img', 'aria-label': label }); ctx = canvas.getContext('2d', { alpha: false }); stage.append(canvas); let last = 0, t = 0;
      const frame = now => {
        if (!canvas.isConnected) { if (last && alive) alive = false; if (last) return; requestAnimationFrame(frame); return; }
        const w = Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio || 1)); if (w && canvas.width !== w) { canvas.width = w; canvas.height = Math.round(w * H / W); }
        const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now; t += dt; S.use(ctx); const k = canvas.width / W; ctx.setTransform(k, 0, 0, k, 0, 0); ctx.globalAlpha = 1; draw(quiet.matches ? 0 : t, dt, ctx); requestAnimationFrame(frame);
      }; requestAnimationFrame(frame);
    },
    relabel: t => canvas.setAttribute('aria-label', t),
    /** An invisible button over part of the picture, so it works by touch, mouse and keyboard. */
    hot(cx, cy, w, hh, label, fn, cls = '') { const b = h('button.hot', { type: 'button', class: cls, 'aria-label': label, style: `left:${(cx - w / 2) / W * 100}%;top:${(cy - hh / 2) / H * 100}%;width:${w / W * 100}%;height:${hh / H * 100}%`, onclick: () => fn(b) }); stage.append(b); return b; },
    choose(label, options, fn, start) { const bs = options.map(([v, t]) => h('button', { type: 'button', 'aria-pressed': String(v === start), onclick: () => { bs.forEach((b, i) => b.setAttribute('aria-pressed', String(options[i][0] === v))); fn(v); } }, t)); const el = h('div.ex-choose', { role: 'group', 'aria-label': label }, h('span', label), h('div.row.tight', bs)); controls.append(el); return { el, set: v => bs.forEach((b, i) => b.setAttribute('aria-pressed', String(options[i][0] === v))) }; },
    slide(label, min, max, value, show, fn, step = 1) { const out = h('output', show(value)), el = h('input', { type: 'range', min, max, step, value, 'aria-label': label, oninput: () => { out.textContent = show(+el.value); el.setAttribute('aria-valuetext', out.textContent); fn(+el.value); } }); const box = h('label.ex-slide', h('span', label, out), el); controls.append(box); return { box, el, set(v) { el.value = v; out.textContent = show(v); } }; },
    press(label, fn, props = {}) { const b = button(label, fn, props); controls.append(b); return b; },
    add: el => (controls.append(el), el),
    drag(fn) { const p = e => { const r = canvas.getBoundingClientRect(); fn((e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H); }; canvas.style.touchAction = 'none'; canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); p(e); }); canvas.addEventListener('pointermove', e => { if (e.buttons) p(e); }); },
    /** A question that finishes mission `i`. Wrong picks can be tried again. */
    ask(i, q, options, right, why, hint) {
      const box = h('fieldset.ex-ask', h('legend', q)), bs = options.map((o, n) => h('button', { type: 'button', onclick: () => { if (n === right) { bs.forEach(b => (b.disabled = true)); bs[n].classList.add('right'); x.ok(i, why); } else { bs[n].disabled = true; bs[n].classList.add('wrong'); x.say(hint ?? 'Not that one. Look again and try another.', 'try'); } } }, o)); box.append(h('div.row.tight', bs)); asks.append(box); return box;
    },
    place: el => asks.append(el),
  };
  missions(); spec.build(x, m);
  const root = h('div.explore', h('p.lead', spec.intro), h('div.ex-grid', h('div.ex-left', stage, note, controls, asks), h('aside', h('h3', 'Your missions'), list, h('p.hint', spec.model ?? 'This is a model. It is simpler than the real thing, and real results can vary.'))));
  if (document.fullscreenEnabled) root.querySelector('aside').append(h('button.quiet', { type: 'button', onclick: () => (document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen()) }, 'Full screen'));
  if (finished) x.say('You finished this before. Explore it again any time.'); return root;
}
