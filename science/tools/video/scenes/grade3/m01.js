import { S, C, W, H, MATTER, on, pop, lerp, at, clamp, ease, tag, text, rect, circ, oval, line, path, arrow, card, cards, cast, particles, mark, tub, degrees, nail, cork, log, ship, glassOf } from './kit.js';
const foil = (x, y, s = 1) => at(x, y, () => path('M-60 24 L-46 -30 L-14 -18 L8 -36 L34 -20 L58 -28 L62 22 L20 34 L-20 22 Z', '#dbe3ec', '#97a3b3', 5), { s });
const table = (rows, k) => { rect(700, 150, 470, 62, [18, 18, 0, 0], C.plum); text('Object', 790, 182, { size: 30, color: '#fff' }); text('Mass', 940, 182, { size: 30, color: '#fff' }); text('In water', 1085, 182, { size: 30, color: '#fff' }); rows.forEach((r, i) => { const a = clamp(k * rows.length - i); rect(700, 212 + i * 72, 470, 72, 0, i % 2 ? '#f6effa' : '#fff'); at(0, 0, () => [790, 940, 1085].forEach((x, j) => text(r[j], x, 249 + i * 72, { size: 32 })), { a }); }); rect(700, 150, 470, 62 + rows.length * 72, 18, null, C.plum, 5); };
export default [
  (t, d) => {
    S.lab('#efe6f5'); rect(110, 430, 460, 26, 8, '#b98a55', '#7a5230', 4); rect(140, 456, 24, 130, 4, '#8b98ab'); rect(516, 456, 24, 130, 4, '#8b98ab');
    if (t > d * 0.32) glassOf(290, 296, 96, 134, 0.75, '#fff'); if (t > d * 0.4) { at(0, 0, () => { circ(900, 300, 150, '#eaf6fd', '#9cc9e6', 5); particles(24, 3, 790, 190, 220, 220, t, 0.18, 7, '#5fb4ea'); }, { a: on(t, d * 0.4) }); }
    tag('desk', 200, 380, t, d * 0.23, { bg: C.brown }); tag('milk', 460, 350, t, d * 0.33, { bg: C.deep }); tag('air', 900, 300, t, d * 0.42, { bg: C.deep, size: 44 });
    tag('matter', 640, 80, t, d * 0.07, { bg: C.plum, size: 54 }); tag('physical property: observe it or measure it', 640, 580, t, d * 0.55, { bg: C.ink, size: 36 });
  },
  (t, d) => {
    S.plain(...MATTER); const v = lerp(22, 0, on(t, d * 0.6, 1.2)) + 22 * on(t, d * 0.78, 1.4), Y = degrees(560, 540, 440, v, 0, 40, 10, 1.25);
    cast('zuri', 210, 610, 420, { shadow: 0.3 });
    if (t > d * 0.61 && t < d * 0.77) { S.rock; at(900, 330, () => { rect(-80, -80, 160, 160, 26, '#dff2fc', '#8fc6e8', 7); path('M-46 -28 L-10 -54 M-46 12 L24 -44', null, '#fff', 11); }, { s: pop(t, d * 0.61) }); tag('water freezes: 0 °C', 940, 470, t, d * 0.63, { bg: C.deep }); }
    if (t > d * 0.77) { S.sun(940, 280, 70, t); tag('warm classroom: 22 °C', 960, 470, t, d * 0.8, { bg: C.orange }); }
    tag('temperature: how hot or cold', 780, 48, t, d * 0.2, { bg: C.plum, size: 42 }); if (v > 0) line(470, Y(v), 536, Y(v), C.red, 6);
  },
  (t, d) => {
    S.lab('#efe6f5'); const k = ease(on(t, d * 0.2, 1)); S.scale(400, 500, t > d * 0.32 ? '150 g' : '0 g', 260); at(400, lerp(300, 484, k), () => { path('M0 -86 C-30 -104 -76 -88 -74 -36 C-72 18 -34 40 0 26 C34 40 72 18 74 -36 C76 -88 30 -104 0 -86 Z', C.red); path('M0 -84 q4 -26 22 -34', null, C.brown, 8); S.leaf(8, -104, 0.5, -0.3); oval(-34, -48, 10, 18, '#ffffff66', null, 0, 0.4); }, { a: 1 });
    if (t > d * 0.66) { S.scale(900, 500, t > d * 0.76 ? '1 g' : '0 g', 260); S.clipm(900, lerp(330, 462, ease(on(t, d * 0.7, 0.8))), 1.2, 1.57); tag('one small paper clip', 900, 390, t, d * 0.8, { bg: C.gray, size: 32 }); }
    tag('mass: how much matter', 640, 96, t, d * 0.22, { bg: C.plum, size: 46 }); tag('grams (g)', 640, 210, t, d * 0.55, { bg: C.deep, size: 40 });
  },
  (t, d) => {
    S.lab('#efe6f5'); const m = ease(on(t, d * 0.2, 1.2)), pull = t > d * 0.27, X = 210;
    S.magnet(X, lerp(180, 300, m), 1.25); for (let i = 0; i < 3; i++) S.clipm(pull ? X - 60 + i * 60 : 130 + i * 80, pull ? lerp(520, 408 + (i % 2) * 10, ease(on(t, d * 0.27, 0.5))) : 520, 1, pull ? 0.2 * (i - 1) : 1.5);
    tag('steel: yes', X, 590, t, d * 0.3, { bg: C.green });
    [['wood', (x) => rect(x - 50, 470, 100, 60, 8, '#c9905a', '#7a4a24', 5), 0.38], ['plastic', x => { rect(x - 42, 456, 84, 74, 14, '#5fb4ea', C.deep, 5); }, 0.42], ['glass', x => { circ(x, 496, 36, '#bfe3f7', '#5a93b8', 5); oval(x - 12, 484, 8, 12, '#fff'); }, 0.46], ['foil', x => foil(x, 500), 0.76]].forEach(([n, fn, f], i) => { const x = 470 + i * 200; if (t > d * f) { fn(x); S.magnet(x, 300, 0.8); mark(x + 66, 410, 0, pop(t, d * f + 0.4)); tag(n, x, 590, t, d * f + 0.1, { bg: C.gray }); } });
    tag('magnetism', 210, 80, t, d * 0.07, { bg: C.plum, size: 44 }); tag('not every metal!', 1070, 200, t, d * 0.64, { bg: C.red, size: 38 });
  },
  (t, d) => {
    S.lab('#efe6f5'); const f = (a, x, y0, y1) => lerp(y0, y1, ease(on(t, d * a, 0.9)));
    tub(170, 230, 940, 330, t, lv => { if (t > d * 0.27) S.rock(320, f(0.28, 0, 160, 522), 0.8); if (t > d * 0.36) cork(480, f(0.37, 0, 160, lv - 4) + (t > d * 0.45 ? Math.sin(t * 2) * 4 : 0), 0.9); if (t > d * 0.63) { log(780, f(0.64, 0, -90, lv + 2) + (t > d * 0.75 ? Math.sin(t * 1.7) * 4 : 0), 320, 96); circ(1010, f(0.72, 0, -40, 542), 13, C.rock, C.gray, 3); } });
    tag('sinks', 320, 610, t, d * 0.33, { bg: C.gray }); tag('floats', 480, 176, t, d * 0.42, { bg: C.deep }); tag('big log: floats', 780, 170, t, d * 0.72, { bg: C.deep, size: 32 }); tag('tiny pebble: sinks', 960, 610, t, d * 0.8, { bg: C.gray, size: 32 }); tag('sink or float? Test it!', 640, 70, t, d * 0.07, { bg: C.plum, size: 42 });
  },
  (t, d) => {
    S.lab('#efe6f5'); const g = ease(on(t, d * 0.2, 1));
    tub(110, 260, 460, 290, t, () => circ(340, lerp(150, 502, g), 42, '#c06a4a', '#8a4428', 5));
    tub(710, 260, 460, 290, t, lv => { if (t > d * 0.32) { const y = lerp(-70, lv + 8, ease(on(t, d * 0.36, 1))) + (t > d * 0.5 ? Math.sin(t * 2) * 4 : 0); at(940, y, () => { path('M-120 -34 Q-96 38 0 38 Q96 38 120 -34 Q92 -14 0 -14 Q-92 -14 -120 -34 Z', '#c06a4a', '#8a4428', 5); }); if (t > d * 0.7) for (let i = 0; i < 5; i++) at(880 + i * 30, y - 34 + Math.sin(t * 3 + i) * 5, () => circ(0, 0, 9, '#eaf6fd', '#7db9dd', 3), { a: on(t, d * 0.72) }); } });
    tag('ball: 50 g', 340, 210, t, d * 0.18, { bg: C.brown }); tag('boat: 50 g', 940, 176, t, d * 0.55, { bg: C.brown }); tag('sinks', 340, 600, t, d * 0.28, { bg: C.gray, size: 40 }); tag('floats', 940, 600, t, d * 0.48, { bg: C.deep, size: 40 }); tag('same clay, new shape', 640, 76, t, d * 0.08, { bg: C.plum, size: 44 }); tag('air inside', 1110, 420, t, d * 0.8, { bg: C.deep, size: 30 });
  },
  (t, d) => {
    S.lab('#efe6f5'); cast('mateo', 230, 610, 430, { shadow: 0.3 }); ['1. Predict', '2. Test', '3. Record'].forEach((s, i) => tag(s, 510, 240 + i * 100, t, d * (0.3 + i * 0.07), { bg: [C.orange, C.deep, C.green][i], size: 38 }));
    table([['spoon', '40 g', 'sinks'], ['wood', '25 g', 'floats'], ['marble', '5 g', 'sinks'], ['cork', '3 g', 'floats']], on(t, d * 0.45, d * 0.22)); tag('You are the scientist!', 640, 76, t, d * 0.08, { bg: C.plum, size: 46 });
    if (t > d * 0.66) { rect(884, 206, 112, 296, 14, null, C.orange, 9); tag('number + unit', 940, 566, t, d * 0.7, { bg: C.orange, size: 36 }); }
  },
  (t, d) => {
    S.sky(); S.sea(330, t, '#5aa9dd', '#1c5f9e'); ship(500, 350 + Math.sin(t * 1.3) * 5, 1.2);
    if (t > d * 0.56) at(500, 350, () => { for (let i = 0; i < 9; i++) circ(-150 + i * 38, 14 + Math.sin(t * 2 + i) * 6, 13, '#eaf6fdcc', '#fff', 3); }, { a: on(t, d * 0.58) });
    nail(1060, lerp(120, 560, ease(on(t, d * 0.76, 1.2))), 1, 0.2); tag('heavy, but it floats', 480, 480, t, d * 0.42, { bg: C.deep, size: 38 }); tag('full of air', 480, 562, t, d * 0.62, { bg: C.plum, size: 38 }); tag('no space for air', 1060, 440, t, d * 0.84, { bg: C.gray, size: 32 });
    at(640, 66, () => { rect(-330, -40, 660, 78, 20, '#fff'); text('“Heavy things always sink.”', -20, 2, { size: 40 }); if (t > d * 0.36) mark(290, -2, 0, pop(t, d * 0.36), 1.2); }, { a: on(t, d * 0.18) });
  },
];
