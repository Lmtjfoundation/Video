// Drawing kit for the lesson videos. Every function draws one frame from time alone,
// so frames can be rendered in any order. Keep the bottom 90 px clear for captions.
export const W = 1280, H = 720, TAU = Math.PI * 2;
let c;
export const use = ctx => (c = ctx);
export const C = {
  ink: '#14213d', paper: '#f4f7fb', white: '#ffffff', water: '#3d9be0', deep: '#1c5f9e', sun: '#ffc93c', red: '#e4572e',
  green: '#3f9b57', leaf: '#2f7d45', brown: '#8a5a3b', sand: '#e3c283', rock: '#8d97a5', steel: '#aab4c2', plum: '#7b4b94',
  orange: '#ee8434', sky1: '#8fd0f5', sky2: '#e4f5fd', night: '#0c1633', copper: '#c9743a', gray: '#5c6778',
};
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const ease = k => { k = clamp(k); return k * k * (3 - 2 * k); };
/** 0→1 starting at time `at`, over `len` seconds. */
export const on = (t, at, len = 0.7) => ease((t - at) / len);
export const pop = (t, at) => { const k = clamp((t - at) / 0.5); return k === 0 ? 0 : 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2; };
export const rnd = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

export const at = (x, y, fn, { s = 1, r = 0, a = 1 } = {}) => {
  if (a <= 0 || s === 0) return;
  c.save(); c.translate(x, y); c.rotate(r); c.scale(s, s); c.globalAlpha *= clamp(a); fn(); c.restore();
};
const paint = (fill, stroke, lw = 4) => {
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.lineJoin = c.lineCap = 'round'; c.stroke(); }
};
export const rect = (x, y, w, h, r = 0, fill = C.white, stroke, lw) => { c.beginPath(); c.roundRect(x, y, w, h, r); paint(fill, stroke, lw); };
export const circ = (x, y, r, fill = C.white, stroke, lw) => { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); paint(fill, stroke, lw); };
export const oval = (x, y, rx, ry, fill = C.white, stroke, lw, rot = 0) => { c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU); paint(fill, stroke, lw); };
export const poly = (pts, fill, stroke, lw, open) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); if (!open) c.closePath(); paint(fill, stroke, lw); };
export const line = (x1, y1, x2, y2, color = C.ink, lw = 5, dash) => { c.save(); if (dash) c.setLineDash(dash); c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); paint(null, color, lw); c.restore(); };
export const path = (d, fill, stroke, lw) => { const p = new Path2D(d); if (fill) { c.fillStyle = fill; c.fill(p); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw ?? 4; c.lineCap = c.lineJoin = 'round'; c.stroke(p); } };
export const grad = (x1, y1, x2, y2, ...stops) => { const g = c.createLinearGradient(x1, y1, x2, y2); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
export const glow = (x, y, r, color) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, color.slice(0, 7) + '00'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
export const clip = (fn, body) => { c.save(); c.beginPath(); fn(c); c.clip(); body(); c.restore(); };

export const text = (s, x, y, { size = 36, color = C.ink, align = 'center', weight = 700, a = 1, font = 'Bricolage' } = {}) => {
  if (a <= 0) return;
  c.save(); c.globalAlpha *= clamp(a); c.font = `${weight} ${size}px ${font}`; c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = color; c.fillText(s, x, y); c.restore();
};
export const wrap = (s, x, y, max, size, opt = {}) => {
  c.font = `${opt.weight ?? 700} ${size}px ${opt.font ?? 'Bricolage'}`;
  const lines = ['']; for (const w of s.split(' ')) { const n = (lines.at(-1) + ' ' + w).trim(); if (c.measureText(n).width > max) lines.push(w); else lines[lines.length - 1] = n; }
  lines.forEach((l, i) => text(l, x, y + i * size * 1.16, { size, ...opt })); return lines.length;
};
/** A word on a solid tag. It pops in at time `t0`. */
export const tag = (s, x, y, t = 9, t0 = 0, { bg = C.ink, color = C.white, size = 34 } = {}) => {
  const k = pop(t, t0); if (!k) return;
  at(x, y, () => { c.font = `700 ${size}px Bricolage`; const w = c.measureText(s).width + size * 1.1; rect(-w / 2, -size * 0.85, w, size * 1.7, size * 0.45, bg); text(s, 0, 2, { size, color }); }, { s: k });
};
export const arrow = (x1, y1, x2, y2, k = 1, color = C.ink, lw = 9) => {
  if (k <= 0) return; const a = Math.atan2(y2 - y1, x2 - x1), len = Math.hypot(x2 - x1, y2 - y1) * k, h = lw * 2.6;
  at(x1, y1, () => { if (len > h) line(0, 0, len - h, 0, color, lw); poly([[len, 0], [len - h * 1.1, -h * 0.7], [len - h * 1.1, h * 0.7]], color); }, { r: a });
};
export const curve = (x1, y1, cx, cy, x2, y2, k = 1, color = C.ink, lw = 9) => {
  if (k <= 0) return; const P = u => [lerp(lerp(x1, cx, u), lerp(cx, x2, u), u), lerp(lerp(y1, cy, u), lerp(cy, y2, u), u)];
  c.beginPath(); for (let i = 0; i <= 40; i++) { const p = P(i / 40 * k * 0.96); i ? c.lineTo(...p) : c.moveTo(...p); } paint(null, color, lw);
  const [ax, ay] = P(k * 0.94), [bx, by] = P(k), h = lw * 2.4;
  at(bx, by, () => poly([[4, 0], [-h, -h * 0.7], [-h, h * 0.7]], color), { r: Math.atan2(by - ay, bx - ax) });
};

/* ---- settings ---- */
export const plain = (a = '#eef3fa', b = '#dfe8f4') => { c.fillStyle = grad(0, 0, 0, H, a, b); c.fillRect(0, 0, W, H); };
export const bench = (top = 540, color = '#cfa97e') => { rect(0, top, W, H - top, 0, color); rect(0, top, W, 10, 0, '#ffffff55'); rect(0, top + 40, W, 3, 0, '#00000012'); };
export const lab = (tint = '#e8effa') => { plain(tint, '#f7fafd'); for (let i = 0; i < 9; i++) rect(i * 160 - 20, 0, 3, 540, 0, '#ffffff90'); bench(); };
export const sky = (a = C.sky1, b = C.sky2) => { c.fillStyle = grad(0, 0, 0, H * 0.8, a, b); c.fillRect(0, 0, W, H); };
export const night = t => { c.fillStyle = grad(0, 0, 0, H, '#070d22', '#1b2a56'); c.fillRect(0, 0, W, H); for (let i = 0; i < 90; i++) circ(rnd(i) * W, rnd(i + 200) * H, 0.8 + rnd(i + 400) * 1.6, `rgba(255,255,255,${0.35 + 0.4 * Math.sin(t * 1.5 + i) ** 2})`); };
export const sun = (x, y, r, t = 0) => { glow(x, y, r * 2.8, '#ffd84daa'); for (let i = 0; i < 12; i++) at(x, y, () => rect(r * 1.25, -4, r * 0.34, 8, 4, C.sun), { r: i * TAU / 12 + t * 0.12 }); circ(x, y, r, C.sun); circ(x - r * 0.2, y - r * 0.2, r * 0.7, '#ffdc6e'); };
export const cloud = (x, y, s = 1, color = '#fff') => at(x, y, () => { oval(0, 18, 92, 30, color); circ(-42, 4, 34, color); circ(2, -16, 46, color); circ(46, 2, 34, color); }, { s });
export const hills = (y, color, amp = 40, off = 0) => { c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 16) c.lineTo(x, y + Math.sin(x * 0.005 + off) * amp + Math.sin(x * 0.011 + off * 2) * amp * 0.35); c.lineTo(W, H); c.closePath(); paint(color); };
export const sea = (y, t, color = C.water, dark = C.deep, amp = 7) => { c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 10) c.lineTo(x, y + Math.sin(x * 0.018 + t * 1.6) * amp); c.lineTo(W, H); c.closePath(); paint(grad(0, y, 0, H, color, dark)); };

/* ---- things ---- */
export const beaker = (x, y, w, h, fill = 0.6, color = '#5fb4ea', body) => {
  const lv = y + h * (1 - fill);
  if (fill > 0) { c.save(); c.globalAlpha *= 0.82; rect(x + 5, lv, w - 10, y + h - lv - 5, [0, 0, 16, 16], color); c.restore(); rect(x + 5, lv, w - 10, 5, 0, '#ffffff88'); }
  body?.(lv);
  path(`M${x - 12} ${y} H${x} V${y + h - 18} Q${x} ${y + h} ${x + 18} ${y + h} H${x + w - 18} Q${x + w} ${y + h} ${x + w} ${y + h - 18} V${y} H${x + w + 12}`, '#ffffff22', '#7d8ea6', 6);
  rect(x + 18, y + 24, 10, h - 60, 5, '#ffffff77');
};
export const scale = (x, y, label, w = 250) => { rect(x - w / 2, y - 16, w, 16, 6, '#d6dde7'); rect(x - w / 2 - 14, y, w + 28, 74, 14, '#3b475c'); rect(x - 82, y + 14, 164, 46, 8, '#c9f2d5'); text(label, x, y + 39, { size: 34, color: '#12472a' }); };
export const magnet = (x, y, s = 1, r = 0) => at(x, y, () => { path('M-60 60 V-10 A60 60 0 0 1 60 -10 V60 H24 V-10 A24 24 0 0 0 -24 -10 V60 Z', C.red); rect(-60, 32, 36, 28, 0, '#dfe5ee'); rect(24, 32, 36, 28, 0, '#dfe5ee'); path('M-46 0 A46 46 0 0 1 -10 -50', null, '#ffffff66', 8); }, { s, r });
export const bar = (x, y, flip, r = 0) => at(x, y, () => { rect(-110, -32, 110, 64, 8, flip ? '#3a6fd8' : C.red); rect(0, -32, 110, 64, 8, flip ? C.red : '#3a6fd8'); text(flip ? 'S' : 'N', -55, 2, { size: 40, color: '#fff' }); text(flip ? 'N' : 'S', 55, 2, { size: 40, color: '#fff' }); }, { r });
export const clipm = (x, y, s = 1, r = 0, color = '#8b98ab') => at(x, y, () => path('M-10 22 V-18 A10 10 0 0 1 10 -18 V20 A15 15 0 0 1 -19 20 V-10', null, color, 5), { s, r });
export const rock = (x, y, s = 1, color = C.rock, r = 0) => at(x, y, () => { poly([[-60, 34], [-70, 0], [-38, -36], [10, -44], [56, -22], [68, 14], [46, 36]], color); poly([[-38, -36], [10, -44], [0, -12], [-44, -4]], '#ffffff40'); poly([[46, 36], [68, 14], [20, 8], [-60, 34]], '#00000022'); }, { s, r });
export const drop = (x, y, s = 1, color = C.water, a = 1) => at(x, y, () => { path('M0 -22 C10 -6 15 2 15 9 A15 15 0 0 1 -15 9 C-15 2 -10 -6 0 -22 Z', color); oval(-5, 8, 3, 6, '#ffffff88'); }, { s, a });
export const leaf = (x, y, s = 1, r = 0, color = C.green) => at(x, y, () => { path('M0 0 C20 -34 66 -38 96 0 C66 34 20 30 0 0 Z', color); path('M4 0 H86 M30 0 L44 -16 M30 0 L44 14 M54 0 L66 -12 M54 0 L66 11', null, '#ffffff66', 3); }, { s, r });
export const plant = (x, y, s = 1, t = 0, flower) => at(x, y, () => { const w = Math.sin(t * 1.4) * 0.03; c.rotate(w); path('M0 0 C-6 -60 8 -120 0 -200', null, C.leaf, 11); leaf(0, -50, 1, -0.5); at(0, -80, () => leaf(0, 0, 1, -0.5, '#4bad66'), { r: 0 }); at(-2, -70, () => { c.scale(-1, 1); leaf(0, 0, 1.05, -0.45, '#4bad66'); }); at(0, -130, () => { c.scale(-1, 1); leaf(0, 0, 0.8, -0.6); }); leaf(2, -145, 0.8, -0.65); if (flower) { for (let i = 0; i < 8; i++) at(0, -212, () => oval(26, 0, 22, 12, flower), { r: i * TAU / 8 }); circ(0, -212, 17, C.sun); } }, { s });
export const tree = (x, y, s = 1, color = C.green, lean = 0) => at(x, y, () => { path(`M-14 0 C-10 -50 ${-8 + lean * 40} -90 ${lean * 70} -130 L${16 + lean * 70} -130 C${14 + lean * 40} -80 14 -50 16 0 Z`, C.brown); at(lean * 95, -165, () => { circ(-44, 14, 44, color); circ(44, 14, 44, color); circ(0, -20, 58, color); circ(-14, -34, 26, '#ffffff22'); }); }, { s });
export const grass = (x, y, w, t = 0, color = C.green, h = 34) => { for (let i = 0; i < w / 9; i++) { const gx = x + i * 9, k = 0.6 + rnd(i) * 0.6, b = Math.sin(t * 2 + i * 0.6) * 5; path(`M${gx} ${y} Q${gx + b * 0.3} ${y - h * k * 0.6} ${gx + b + (rnd(i + 9) - 0.5) * 10} ${y - h * k}`, null, i % 3 ? color : '#66b86f', 4); } };
export const battery = (x, y, s = 1) => at(x, y, () => { rect(-90, -34, 170, 68, 12, '#2c3852'); rect(38, -34, 42, 68, [0, 12, 12, 0], C.copper); rect(80, -14, 13, 28, 4, '#c9d1dc'); text('−', -66, 0, { size: 42, color: '#fff' }); text('+', 58, 0, { size: 40, color: '#fff' }); }, { s });
export const bulb = (x, y, lit = 0, s = 1) => { if (lit > 0) { c.save(); c.globalAlpha *= lit; glow(x, y - 20 * s, 210 * s, '#ffd84dcc'); c.restore(); } at(x, y, () => { rect(-20, 36, 40, 38, 6, '#8f9bab'); line(-20, 48, 20, 48, '#66717f', 3); line(-20, 60, 20, 60, '#66717f', 3); path('M-22 38 C-24 16 -56 6 -56 -32 A56 56 0 0 1 56 -32 C56 6 24 16 22 38 Z', lit > 0.5 ? '#ffeaa0' : '#e9eff6', '#8f9bab', 4); path('M-14 36 L-18 -20 L-6 -34 L0 -16 L6 -34 L18 -20 L14 36', null, lit > 0.5 ? C.orange : '#717d8d', 4); }, { s }); };
export const person = (x, y, s = 1, { shirt = C.orange, skin = '#a8693f', hair = '#2a1b16', arm = 0.4, arm2 = -0.4, leg = 0 } = {}) => at(x, y, () => {
  const L = (a, b, r, col, w) => at(a, b, () => { rect(-w / 2, 0, w, 78, w / 2, col); }, { r });
  L(-14, -84, leg, '#2d3f66', 24); L(14, -84, -leg, '#2d3f66', 24);
  const A = (a, r) => at(a, -166, () => { rect(-10, 0, 20, 44, 10, shirt); rect(-8, 34, 16, 40, 8, skin); }, { r });
  A(-30, arm); A(30, arm2); rect(-34, -178, 68, 104, 26, shirt); rect(-10, -196, 20, 24, 8, skin);
  circ(0, -224, 34, skin); c.beginPath(); c.arc(0, -228, 36, Math.PI * 0.98, TAU * 1.01); c.closePath(); paint(hair); circ(-11, -221, 3.6, C.ink); circ(12, -221, 3.6, C.ink); path('M-10 -207 Q1 -198 12 -207', null, C.ink, 3); }, { s });
export const ball = (x, y, r, color = C.red, spin = 0) => { circ(x, y, r, color); at(x, y, () => { path(`M${-r * 0.9} 0 Q0 ${-r * 0.55} ${r * 0.9} 0 M0 ${-r * 0.95} V${r * 0.95}`, null, '#ffffff99', Math.max(2, r * 0.1)); }, { r: spin }); oval(x - r * 0.35, y - r * 0.45, r * 0.2, r * 0.13, '#ffffffaa', null, 0, -0.6); };
export const car = (x, y, s = 1, color = C.red, spin = 0) => at(x, y, () => { path('M-86 -18 Q-86 -46 -54 -48 L-32 -78 H30 L56 -48 Q88 -44 88 -18 Z', color); path('M-24 -70 H-4 V-49 H-40 Z M6 -70 H25 L42 -49 H6 Z', '#d6ecfb'); for (const w of [-48, 50]) { circ(w, -16, 19, C.ink); circ(w, -16, 9, '#c9d1dc'); at(w, -16, () => line(0, -8, 0, 8, C.ink, 3), { r: spin }); } }, { s });
/** Moon at phase p (0 new, .25 first quarter, .5 full, .75 third quarter), as seen from Texas. */
export const moon = (x, y, r, p) => {
  circ(x, y, r, '#2a3558'); const k = Math.cos(p * TAU); // k=1 new, -1 full
  c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip(); c.beginPath();
  const right = p <= 0.5, s = right ? 1 : -1;
  for (let i = 0; i <= 40; i++) { const a = -Math.PI / 2 + Math.PI * i / 40; c.lineTo(x + s * Math.cos(a) * r, y + Math.sin(a) * r); }
  for (let i = 40; i >= 0; i--) { const a = -Math.PI / 2 + Math.PI * i / 40; c.lineTo(x + s * k * Math.cos(a) * r, y + Math.sin(a) * r); }
  c.closePath(); c.fillStyle = '#f2ecd8'; c.fill(); c.clip();
  for (const [a, b, q] of [[-0.3, -0.35, 0.24], [0.2, -0.45, 0.16], [0.35, 0.05, 0.2], [-0.25, 0.2, 0.3], [0.1, 0.55, 0.12]]) circ(x + a * r, y + b * r, q * r, '#d3cbb2');
  c.restore();
};
export const axes = (x, y, w, h, xl, yl) => { line(x, y, x, y - h, C.ink, 5); line(x, y, x + w, y, C.ink, 5); text(yl, x - 14, y - h - 30, { size: 26, align: 'left' }); if (xl) text(xl, x + w / 2, y + 64, { size: 26 }); };
export const panel = (x, y, w, h, title, color) => { rect(x, y, w, h, 26, '#fff'); rect(x, y, w, 62, [26, 26, 0, 0], color); text(title, x + w / 2, y + 33, { size: 32, color: '#fff' }); };
