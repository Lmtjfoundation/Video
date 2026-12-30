// Small helpers shared by every page. All text goes in as text, never as HTML.
export function h(tag, props, ...kids) {
  if (props instanceof Node || typeof props === 'string' || typeof props === 'number' || Array.isArray(props)) { kids.unshift(props); props = null; }
  const [name, ...cls] = tag.split('.'), el = document.createElement(name || 'div'); if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className += ' ' + v;
    else if (k === 'style') el.style.cssText = v;
    else if (k in el && !['list', 'form', 'width', 'height', 'role'].includes(k) && !k.includes('-')) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  add(el, kids); return el;
}
const add = (el, kids) => { for (const k of kids.flat(9)) if (k != null && k !== false) el.append(k instanceof Node ? k : String(k)); };
export const fill = (el, ...kids) => { el.replaceChildren(); add(el, kids); return el; };
const NS = 'http://www.w3.org/2000/svg';
export const svg = (d, { size = 24, label, fill: f = 'none', stroke = 'currentColor', w = 2 } = {}) => {
  const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', size); s.setAttribute('height', size); s.setAttribute('class', 'icon');
  if (label) { s.setAttribute('role', 'img'); s.setAttribute('aria-label', label); } else s.setAttribute('aria-hidden', 'true');
  for (const one of [].concat(d)) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', one); p.setAttribute('fill', f); p.setAttribute('stroke', stroke); p.setAttribute('stroke-width', w); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round'); s.append(p); }
  return s;
};
export const I = {
  video: 'M7 4.500v15l13-7.500z', reading: 'M12 6.500C10 5 7 4.500 3.500 4.500v13.500c3.500 0 6.500.5 8.500 2 2-1.500 5-2 8.500-2V4.500C17 4.500 14 5 12 6.500zm0 0V20', lab: 'M9 3h6M10 3v6l-5.500 9.500A1.700 1.700 0 0 0 6 21h12a1.700 1.700 0 0 0 1.500-2.500L14 9V3M7.300 14.500h9.400',
  quiz: 'M5 4h14v16H5zM8.500 9l1.500 1.500L12.500 8M8.500 15l1.500 1.500 2.500-2.500M15 9.500h1.500M15 15.500h1.500', test: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', exam: 'M12 3a5.500 5.500 0 1 0 0 11a5.500 5.500 0 0 0 0-11zM8.500 13L7 21l5-2.500 5 2.500-1.500-8M9.800 8.500l1.600 1.600 2.900-3', check: 'M5 12.500l4.500 4.500L19 7.500', cross: 'M6 6l12 12M18 6L6 18', lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3',
  sound: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11', mute: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5', print: 'M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z', back: 'M14 6l-6 6 6 6', next: 'M10 6l6 6-6 6', stop: 'M7 7h10v10H7z', explore: 'M10.5 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.500 15.500L20.500 20.500M8 10.500h5M10.500 8v5', bell: 'M6 16.500c1.500-1.800 1.500-3.500 1.500-6a4.500 4.500 0 0 1 9 0c0 2.500 0 4.200 1.500 6zM10.500 19.500h3', clock: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4.500l3 2',
  down: 'M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14',
};
export const icon = (name, o) => svg(I[name], { ...(name === 'video' && { fill: 'currentColor' }), ...o });
// The twelve pictures used for picture passwords.
const PICS = {
  star: ['#d99a00', 'M12 3l2.700 5.800 6.300.8-4.600 4.300 1.200 6.300L12 17.100l-5.600 3.100 1.200-6.300L3 9.600l6.300-.8z'], sun: ['#e07b00', 'M12 7.500a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9zM12 2v2.500M12 19.500V22M2 12h2.500M19.500 12H22M5 5l1.800 1.800M17.200 17.200L19 19M19 5l-1.800 1.800M6.800 17.200L5 19'], moon: ['#5b6fb5', 'M19.500 14.500A8.500 8.500 0 0 1 9.500 4.500a8.500 8.500 0 1 0 10 10z'], leaf: ['#2b7a41', 'M4 20C4 9 10 4 20.500 4 20.500 14.500 15 19.500 7 17.500M4 20c2-5 5-8 10-10'],
  fish: ['#1f6fb2', 'M3 12c3.500-6 10-6 13.500-1.500L21 7v10l-4.500-3.500C13 18 6.500 18 3 12zM7.500 11v.1'], cactus: ['#3b8a4e', 'M9.500 21V6a2.500 2.500 0 0 1 5 0v15zM9.500 15H7.500A2.500 2.500 0 0 1 5 12.500V10M14.500 13h2a2.500 2.500 0 0 0 2.500-2.500V8'], rocket: ['#c2440f', 'M12 2.500c4 3 5 7.500 4 13H8c-1-5.500 0-10 4-13zM8 12l-3 4v3l3.500-2M16 12l3 4v3l-3.500-2M10.500 19l1.500 3 1.500-3M12 8.500v.1'], bell: ['#b77b00', 'M5 17c2-2 2-4 2-7a5 5 0 0 1 10 0c0 3 0 5 2 7zM10 20.500h4'],
  drop: ['#2a8fd0', 'M12 3c4 5 6.500 8 6.500 11.500a6.500 6.500 0 0 1-13 0C5.500 11 8 8 12 3z'], key: ['#7b4b94', 'M8 11.500a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM11 12.700L20 4M17 7l2.500 2.500M14 10l2 2'], cloud: ['#5c7a99', 'M7 18.500a4 4 0 0 1-.5-8A5.500 5.500 0 0 1 17 9.500a4.500 4.500 0 0 1 .5 9z'], heart: ['#c9344f', 'M12 20C5 15.500 3 12 3 8.800A4.600 4.600 0 0 1 12 7a4.600 4.600 0 0 1 9 1.800C21 12 19 15.500 12 20z'],
};
export const picture = (name, size = 40) => svg(PICS[name][1], { size, stroke: PICS[name][0], fill: PICS[name][0] + '26', w: 1.8 });

export const say = text => { const el = document.getElementById('say'); el.textContent = ''; setTimeout(() => (el.textContent = text), 40); };
export function toast(text, bad) { document.querySelector('.toast')?.remove(); const t = h('div.toast', { class: bad ? 'bad' : '' }, text); document.body.append(t); say(text); setTimeout(() => t.remove(), bad ? 7000 : 3500); }

let lost = () => {};
export const onSignedOut = fn => (lost = fn);
export async function api(method, path, body) {
  let r; try { r = await fetch('/api' + path, { method, headers: method === 'GET' ? {} : { 'content-type': 'application/json' }, body: method === 'GET' ? undefined : JSON.stringify(body ?? {}) }); } catch { throw Object.assign(new Error('No connection to the server. Check the internet and try again.'), { offline: true }); }
  const out = await r.json().catch(() => ({ error: 'The server sent something unexpected. Try again.' }));
  if (!r.ok) { if (r.status === 401 && path !== '/login') lost(); throw Object.assign(new Error(out.error), { status: r.status }); }
  return out;
}
/** Run an action from a button: no double clicks, and errors are shown. */
export const act = fn => async e => { const b = e?.currentTarget; if (b?.disabled) return; if (b) b.disabled = true; try { await fn(e); } catch (x) { toast(x.message, true); } finally { if (b) b.disabled = false; } };
export const button = (label, fn, props = {}) => h('button', { type: 'button', ...props, onclick: act(fn) }, props.icon && icon(props.icon, { size: 20 }), label);

/** A form in a dialog. Resolves with the values, or null if it was closed. */
export function ask({ title, body, fields = [], yes = 'Save', danger, check }) {
  return new Promise(done => {
    const error = h('p.error', { role: 'alert', hidden: true }), els = {};
    const go = h('button.primary', { type: 'submit', class: danger ? 'danger' : '' }, yes);
    const form = h('form', { method: 'dialog', onsubmit: async e => { e.preventDefault(); go.disabled = true; const v = Object.fromEntries(Object.entries(els).map(([k, el]) => [k, el.type === 'checkbox' ? el.checked : el.value])); try { const r = check ? await check(v) : v; out = r ?? v; d.close(); } catch (x) { error.textContent = x.message; error.hidden = false; go.disabled = false; } } },
      h('h2', title), body, fields.map(f => { const id = 'f-' + f.name, el = (els[f.name] = f.options ? h('select', { id }, f.options.map(([v, l]) => h('option', { value: v, selected: v === f.value }, l))) : h(f.rows ? 'textarea' : 'input', { id, name: f.name, value: f.value ?? '', required: f.required, ...(f.rows ? { rows: f.rows } : { type: f.type ?? 'text' }), autocomplete: f.autocomplete ?? 'off', ...f.props })); return h('div.field', h('label', { htmlFor: id }, f.label), f.hint && h('p.hint', { id: id + '-h' }, f.hint), el); }),
      error, h('div.row', go, h('button', { type: 'button', onclick: () => d.close() }, 'Cancel')));
    let out = null; const d = h('dialog', { onclose: () => { d.remove(); done(out); }, 'aria-label': title }, form); document.body.append(d); d.showModal(); (Object.values(els)[0] ?? go).focus();
  });
}

/* Sounds: short, soft tones. They can be switched off, and nothing depends on hearing them. */
let ctx; export const sound = { get on() { return localStorage.getItem('sound') !== 'off'; }, set on(v) { localStorage.setItem('sound', v ? 'on' : 'off'); } };
export function chime(notes = [76, 79, 84], gap = 0.09) {
  if (!sound.on) return; try { ctx ??= new AudioContext(); ctx.resume(); notes.forEach((n, i) => { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + 0.02 + i * gap; o.type = 'triangle'; o.frequency.value = 440 * 2 ** ((n - 69) / 12); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.12, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.55); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.6); }); } catch { /* sound is optional */ }
}
/** "Read aloud" with the voice built into the device. Returns nothing where that is missing. */
export function readAloud(getParts, label = 'Read aloud') {
  if (!('speechSynthesis' in window)) return null;
  const S = window.speechSynthesis; let run = 0; const set = on => fill(b, icon(on ? 'stop' : 'sound', { size: 20 }), on ? 'Stop' : label), clear = () => document.querySelectorAll('.speaking').forEach(e => e.classList.remove('speaking'));
  const b = h('button.quiet', { type: 'button', onclick: () => {
    const was = b.dataset.on; S.cancel(); clear(); run++; document.querySelectorAll('[data-on]').forEach(o => o !== b && o.dispatchEvent(new Event('stopped'))); if (was) { delete b.dataset.on; set(false); return; }
    const me = run, parts = getParts(); b.dataset.on = 1; set(true);
    const next = i => { clear(); if (me !== run || !b.isConnected) return; const p = parts[i]; if (!p) { delete b.dataset.on; set(false); return; } const [el, text] = p instanceof Element ? [p, p.innerText] : [null, p]; el?.classList.add('speaking'); const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; u.rate = 0.92; u.onend = () => next(i + 1); u.onerror = () => { if (me === run) { delete b.dataset.on; set(false); clear(); } }; S.speak(u); };
    next(0);
  }, onstopped: () => { run++; delete b.dataset.on; set(false); } }); set(false); return b;
}
export const stopReading = () => window.speechSynthesis?.cancel();

export const bold = s => s.split('**').map((t, i) => (i % 2 ? h('strong.term', t) : t));
export const score = n => (n == null ? '–' : `${Math.round(n)}%`);
export const when = iso => { if (!iso) return 'Never'; const d = new Date(iso), days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5); return days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : days < 7 ? `${days} days ago` : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
export const dataTable = t => h('div.scroll', h('table.data', h('thead', h('tr', t.cols.map(c => h('th', { scope: 'col' }, c)))), h('tbody', t.rows.map(r => h('tr', [].concat(r).map((c, i) => h(i ? 'td' : 'th', i ? {} : { scope: 'row' }, c)))))));

export const STEP = { video: 'Watch', explore: 'Explore', reading: 'Read', lab: 'Lab', quiz: 'Quiz', test: 'Test', exam: 'Final test', final: 'Course final exam' };
export const listOf = a => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
/** A due date in plain words, in the time zone of this device. */
export function due(iso) {
  const d = new Date(iso), days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5), time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return `${days === 0 ? 'today' : days === 1 ? 'tomorrow' : days === -1 ? 'yesterday' : d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} at ${time}`;
}
export const cast = (name, cls = '') => h('img.cast', { src: `/media/cast/${name}.webp`, alt: '', class: cls });
