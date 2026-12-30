import * as S from '../../stage.js'; const { C, on, pop, lerp, at } = S;
const pong = (v, n) => { const m = v % (2 * n); return m > n ? 2 * n - m : m; };
export default [
  (t, d) => { S.lab('#efe6f5'); at(270, 505, () => S.rock(0, 0, 1.9), { s: pop(t, d * 0.28) }); S.tag('rock', 270, 330, t, d * 0.32, { bg: C.plum });
    at(640, 540, () => { S.rect(-56, -250, 112, 250, 26, '#cfe9fb'); S.rect(-50, -170, 100, 164, 20, C.water); S.rect(-30, -290, 60, 44, 8, C.plum); S.rect(-36, -230, 12, 190, 6, '#ffffff88'); }, { s: pop(t, d * 0.42) }); S.tag('water', 640, 200, t, d * 0.48, { bg: C.plum });
    const k = on(t, d * 0.62, 2.2); if (k) { S.line(1010, 540, 1010, 420, '#8090a8', 4); S.oval(1010, 420 - 95 * k, 30 + 62 * k, 34 + 78 * k, C.red); S.oval(985, 385 - 95 * k, 12 * k, 22 * k, '#ffffff77', null, 0, 0.4); } S.tag('air', 1010, 160, t, d * 0.75, { bg: C.plum }); },
  (t, d) => { S.lab('#efe6f5'); const k = on(t, d * 0.3), n = Math.round(66 * on(t, d * 0.4, 1)), m = Math.round(12 * on(t, d * 0.62, 1));
    S.scale(360, 480, n + ' g'); S.scale(900, 480, m + ' g'); S.circ(360, lerp(120, 430, k), 34, S.grad(330, 100, 390, 460, '#dfe6ee', '#7e8b9c')); S.circ(348, lerp(108, 418, k), 9, '#fff');
    const f = on(t, d * 0.5); S.circ(900, lerp(100, 344, f), 120, '#f6d9e6'); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 104 * Math.sqrt(i / 26); S.circ(900 + Math.cos(a) * r, lerp(100, 344, f) + Math.sin(a) * r, 7, '#e9bfd2'); }
    S.tag('steel: small', 360, 300, t, d * 0.45, { bg: C.gray }); S.tag('foam: big', 900, 160, t, d * 0.65, { bg: C.plum }); },
  (t, d) => { S.lab('#efe6f5'); const jar = (x, name, t0, body) => { const a = on(t, t0); at(0, 0, () => { body(); S.beaker(x - 110, 230, 220, 300, 0); }, { a }); S.tag(name, x, 160, t, t0 + 0.3, { bg: C.plum }); };
    jar(240, 'solid', d * 0.1, () => { S.rect(180, 410, 118, 115, 12, '#c9ecff', '#8fc9ea', 4); S.rect(196, 426, 30, 60, 8, '#ffffff99'); });
    jar(640, 'liquid', d * 0.4, () => { S.rect(536, 375, 208, 150, [0, 0, 16, 16], C.water); S.rect(536, 375 + Math.sin(t * 2) * 2, 208, 7, 0, '#a9d9f8'); });
    jar(1040, 'gas', d * 0.68, () => { S.rect(930, 222, 220, 12, 4, '#7d8ea6'); for (let i = 0; i < 26; i++) S.circ(950 + pong(S.rnd(i) * 360 + t * (30 + 40 * S.rnd(i + 5)), 180), 252 + pong(S.rnd(i + 50) * 520 + t * (35 + 30 * S.rnd(i + 90)), 260), 8, '#a77cc0'); }); },
  (t, d) => { S.lab('#efe6f5'); S.rect(300, 230, 680, 300, 18, '#ffffff66'); S.rect(306, 290, 668, 234, [0, 0, 14, 14], C.water); S.rect(306, 288 + Math.sin(t * 2) * 2, 668, 8, 0, '#b7e0fa');
    const a = on(t, d * 0.35, 0.9), b = on(t, d * 0.65, 1.5); at(470, lerp(60, 286, a) + Math.sin(t * 2.2) * 4 * a, () => { S.rect(-46, -34, 92, 68, 12, '#c99763'); for (let i = 0; i < 9; i++) S.circ(-34 + S.rnd(i) * 68, -24 + S.rnd(i + 20) * 48, 3, '#9b6e40'); });
    at(810, lerp(60, 492, b), () => { S.poly([...Array(6)].map((_, i) => [Math.cos(i * S.TAU / 6) * 42, Math.sin(i * S.TAU / 6) * 34]), C.steel, '#76839a', 5); S.circ(0, 0, 16, '#4c86b8'); }, { r: b * 0.3 });
    S.path('M300 230 V512 Q300 530 318 530 H962 Q980 530 980 512 V230', null, '#7d8ea6', 7); S.tag('cork: less dense, floats', 470, 170, t, d * 0.42, { bg: C.plum, size: 28 }); S.tag('steel: more dense, sinks', 850, 420, t, d * 0.8, { bg: C.gray, size: 28 }); },
  (t, d) => { S.lab('#efe6f5'); const k = on(t, d * 0.15, 1); S.magnet(330, 200, 1.5, Math.PI * 0); for (let i = 0; i < 6; i++) { const x = 230 + i * 42; S.clipm(lerp(x, 262 + (i % 2) * 136, k), lerp(515, 318 + (i >> 1) * 34, k), 1, k * (i - 2.5) * 0.2); } S.tag('steel: pulled', 330, 470, t, d * 0.22, { bg: C.plum, size: 28 });
    at(730, 430, () => { S.rect(-62, -110, 124, 210, 18, S.grad(-62, 0, 62, 0, '#b9c4d2', '#f3f6fa', '#a9b5c5')); S.rect(-62, -70, 124, 90, 0, C.water); S.oval(0, -108, 58, 14, '#dfe6ee', '#9aa7b8', 4); }, { a: on(t, d * 0.35) }); S.tag('aluminum: not pulled', 730, 270, t, d * 0.42, { bg: C.gray, size: 28 });
    at(1080, 330, () => { S.rect(-26, -190, 52, 330, 26, '#fff', '#8190a6', 6); S.circ(0, 160, 46, C.red, '#8190a6', 6); const h = lerp(60, 200, on(t, d * 0.72, 2)); S.rect(-10, 150 - h, 20, h, 10, C.red); for (let i = 0; i < 8; i++) S.line(26, -150 + i * 34, 44, -150 + i * 34, C.gray, 4); }, { a: on(t, d * 0.62) }); S.tag('24°C', 1080, 90, t, d * 0.82, { bg: C.red }); },
];
