/*
 * The ad's motion: window.init(data) builds the page once, window.render(t) poses every element for time t (seconds)
 * and resolves when the frame is ready to capture. Times come from timeline.json and from the spoken words
 * (timing.json), so the captions and on-screen cues land on the voiceover.
 */
"use strict";

const PULSE = "M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2";
const W = 1080, H = 1920;
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const P = (t, a, b) => clamp((t - a) / (b - a));
const lerp = (a, b, x) => a + (b - a) * x;
const E = {
  outCubic: (x) => 1 - Math.pow(1 - x, 3),
  outQuint: (x) => 1 - Math.pow(1 - x, 5),
  inCubic: (x) => x * x * x,
  inOutCubic: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  inOutSine: (x) => -(Math.cos(Math.PI * x) - 1) / 2,
  outExpo: (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x)),
  outBack: (x, c = 1.70158) => 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2),
};

let TL, TM;
const pending = [];

/** Poses an element: opacity, translate, scale, rotation, blur, brightness. Hidden when fully transparent. */
function css(el, o) {
  const st = el.style;
  const op = o.o === undefined ? 1 : clamp(o.o);
  st.opacity = op.toFixed(4);
  st.visibility = op <= 0.002 ? "hidden" : "visible";
  const tf = [];
  if (o.x || o.y) tf.push(`translate(${(o.x || 0).toFixed(2)}px,${(o.y || 0).toFixed(2)}px)`);
  if (o.s !== undefined && Math.abs(o.s - 1) > 1e-5) tf.push(`scale(${o.s.toFixed(5)})`);
  if (o.r) tf.push(`rotate(${o.r.toFixed(3)}deg)`);
  st.transform = tf.join(" ");
  const f = [];
  if (o.blur > 0.05) f.push(`blur(${o.blur.toFixed(2)}px)`);
  if (o.bright !== undefined && Math.abs(o.bright - 1) > 0.002) f.push(`brightness(${o.bright.toFixed(3)})`);
  st.filter = f.join(" ");
}
/** Takes an element (and everything in it) out of the picture, or puts it back. */
const show = (el, on) => { el.style.display = on ? "" : "none"; };

/** A frame of the JET teaser (24 fps), loaded and decoded before the screenshot. */
function video(img, sec) {
  const n = clamp(Math.floor(sec * TL.jet.fps + 1e-6), 0, 239);
  const src = `/media/jet/${String(n).padStart(4, "0")}.jpg`;
  if (img.dataset.src !== src) {
    img.dataset.src = src;
    img.src = src;
    pending.push(img.decode().catch(() => {}));
  }
}

/** Times for display words: one to one when the counts match, else by spelling (letters and digits) across Whisper's words. */
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
function align(id, display) {
  const ws = TM[id].words;
  if (ws.length === display.length) return display.map((d, i) => ({ text: d, s: ws[i].s, e: ws[i].e }));
  const chars = [];
  for (const w of ws) {
    const n = norm(w.w);
    for (let i = 0; i < n.length; i++) chars.push({ s: w.s + ((w.e - w.s) * i) / n.length, e: w.s + ((w.e - w.s) * (i + 1)) / n.length });
  }
  let k = 0;
  return display.map((d) => {
    const n = norm(d).length || 1;
    const a = chars[Math.min(k, chars.length - 1)], b = chars[Math.min(k + n - 1, chars.length - 1)];
    k += n;
    return { text: d, s: a.s, e: b.e };
  });
}
const word = (id, i) => TM[id].words[i];

/** Words that rise into place as they are spoken. */
function popWord(el, t, at, exitAt, d = 0.22) {
  const u = E.outCubic(P(t, at, at + d));
  const x = exitAt === undefined ? 0 : E.inCubic(P(t, exitAt, exitAt + 0.16));
  css(el, { o: u * (1 - x), y: lerp(54, 0, u) - 26 * x, s: lerp(0.9, 1, u) * (1 + 0.04 * x), blur: 12 * (1 - u) + 8 * x });
}

/* ------------------------------------------------------------------ build */

let hookW1, hookW2a, hookW2b, capChunks, rows, ticks, typeTimes, nets, posts, sparks, pulseLen;

function build(data) {
  TL = data.timeline;
  TM = data.timing;
  for (const p of $$("path.pulse")) p.setAttribute("d", PULSE);
  pulseLen = $("#endLogo path.pulse").getTotalLength();

  // Hook text: "Got an idea?" then "Vueio turns it into / a finished video."
  const a1 = align("a1", ["Got", "an", "idea?", "Vueio", "turns", "it", "into", "a", "finished", "video."]);
  const span = (w) => { const s = document.createElement("span"); s.className = "word"; s.textContent = w.text; return s; };
  const join = (box, ws) => ws.map((w, i) => { const s = span(w); box.append(s); if (i < ws.length - 1) box.append(" "); return { el: s, ...w }; });
  hookW1 = join($("#hookT1"), a1.slice(0, 3));
  hookW2a = join($("#hookT2 .a"), a1.slice(3, 7));
  hookW2b = join($("#hookT2 .b"), a1.slice(7));

  // Story captions, a short phrase at a time, the spoken word in mint.
  const caps = $("#caps");
  capChunks = [];
  for (const [id, words, sizes] of [
    ["n1", ["Dresden,", "2019.", "The", "street", "lights", "go", "dark."], [2, 5]],
    ["n2", ["Two", "thieves.", "One", "axe.", "A", "vault", "of", "jewels."], [2, 2, 4]],
    ["n3", ["Their", "getaway", "car?", "Set", "on", "fire."], [3, 3]],
  ]) {
    const al = align(id, words);
    let k = 0;
    for (const n of sizes) {
      const box = document.createElement("div");
      box.className = "cap";
      caps.append(box);
      capChunks.push({ el: box, words: join(box, al.slice(k, k + n)) });
      k += n;
    }
  }
  capChunks.forEach((c, i) => {
    const next = capChunks[i + 1];
    c.from = c.words[0].s - 0.1;
    c.to = Math.min(next ? next.words[0].s - 0.22 : Infinity, c.words.at(-1).e + 0.5);
  });

  // Story to Video progress rows; each finishes on the word that names it.
  const ring = `<circle cx="28" cy="28" r="24" fill="none" stroke="rgba(255,255,255,.16)" stroke-width="4"/>` +
    `<path class="arc" d="M28 4 A24 24 0 0 1 52 28" fill="none" stroke="#3ef0a8" stroke-width="4" stroke-linecap="round"/>` +
    `<g class="done"><circle cx="28" cy="28" r="27" fill="#3ef0a8"/><path d="M16.5 28.5l7.5 7.5L40 20" fill="none" stroke="#07080b" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  rows = $$("#prog .row").map((el, i) => {
    el.style.top = `${296 + i * 86}px`;
    const ic = el.querySelector(".ic");
    ic.innerHTML = ring;
    return { el, arc: ic.querySelector(".arc"), done: ic.querySelector(".done"), det: el.querySelector(".det"), thumbs: [...el.querySelectorAll(".thumb")] };
  });
  ticks = [word("a3", 1).s + 0.1, word("a3", 3).s + 0.1, word("a3", 5).s + 0.1, word("a3", 8).s + 0.1, TL.ui.zoom - 0.12];
  for (const [id, n] of [["#vbars", 12], ["#mbars", 7]]) $(id).innerHTML = "<i></i>".repeat(n);

  // Typing: a human rhythm, faster than life.
  let r = 7;
  const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  const gaps = [...TL.idea].map((ch) => (ch === " " ? 1.5 : 1) * (0.6 + rnd() * 0.8));
  const total = gaps.reduce((a, b) => a + b, 0);
  let acc = 0;
  typeTimes = gaps.map((g) => (acc += g) / total).map((f) => lerp(TL.ui.typeStart, TL.ui.typeEnd, f));

  // Autopilot: a week of posts, then the networks.
  const cal = $("#cal");
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const pics = ["h1", "c1", "h3", "c2", "h2", "c3", "jet"];
  const when = ["9:00", "12:30", "18:00", "8:15", "17:45", "11:00", "19:30"];
  posts = days.map((d, i) => {
    const x = 44 + i * 121.1;
    cal.insertAdjacentHTML("beforeend", `<div class="day" style="left:${x}px">${d}</div><div class="slot" style="left:${x + 8.5}px"></div>`);
    const src = pics[i] === "jet" ? "/media/jet/0036.jpg" : `/media/stills/${pics[i]}.jpg`;
    const p = document.createElement("div");
    p.className = "post";
    p.style.left = `${x + 8.5}px`;
    p.innerHTML = `<img src="${src}">`;
    const w = document.createElement("div");
    w.className = "when";
    w.style.left = `${x}px`;
    w.textContent = when[i];
    cal.append(p, w);
    return { p, w };
  });
  const box = $("#nets");
  nets = ["TikTok", "Instagram", "YouTube", "Facebook", "X", "LinkedIn"].map((n) => {
    const el = document.createElement("div");
    el.className = "net";
    el.innerHTML = `<span class="ok"><svg viewBox="0 0 24 24" width="28" height="28"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#07080b" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>${n}`;
    box.append(el);
    return { el, ok: el.querySelector(".ok") };
  });
  for (const row of [nets.slice(0, 3), nets.slice(3)]) {
    const gap = 22;
    const width = row.reduce((a, n) => a + n.el.offsetWidth, 0) + gap * (row.length - 1);
    let x = (W - width) / 2;
    for (const n of row) { n.el.style.left = `${x}px`; x += n.el.offsetWidth + gap; }
  }
  nets.forEach((n, i) => { n.el.style.top = `${i < 3 ? 0 : 112}px`; });

  // End card: QR code, link, a few drifting sparks.
  $("#endQr").innerHTML = data.qr;
  $("#endLink").textContent = TL.link;
  let q = 11;
  const rq = () => ((q = (q * 48271) % 2147483647) / 2147483647);
  sparks = Array.from({ length: 34 }, () => {
    const el = document.createElement("div");
    el.className = "spark";
    const size = 2 + rq() * 4.5;
    el.style.width = el.style.height = `${size}px`;
    if (rq() < 0.55) el.style.background = "#7dfcc6";
    $("#sparks").append(el);
    return { el, x: 80 + rq() * 920, y: 180 + rq() * 1500, v: 18 + rq() * 40, ph: rq() * 6.28, f: 1.2 + rq() * 2.4 };
  });
}

window.init = async (data) => {
  build(data);
  await document.fonts.ready;
  await Promise.all($$("img[src]").map((i) => i.decode().catch(() => {})));
  return { fonts: [...document.fonts].filter((f) => f.status === "loaded").length };
};

/* ------------------------------------------------------------------ scenes */

function shot(el, t, a, b, o = {}) {
  const on = t >= a && t < b;
  show(el, on);
  if (!on) return;
  const local = t - a, dur = b - a;
  const img = el.querySelector("img");
  if (o.video !== undefined) video(img, o.video + local);
  const k = o.k || [1.04, 1.1];
  const punch = o.punch === false ? 0 : 1 - E.outExpo(P(local, 0, 0.24));
  const s = lerp(k[0], k[1], local / dur) + 0.1 * punch;
  const fadeIn = o.fadeIn ? E.inOutSine(P(t, a, a + o.fadeIn)) : 1;
  css(el, { o: fadeIn * (o.alpha ?? 1), blur: o.punch === false ? 0 : 14 * (1 - E.outCubic(P(local, 0, 0.13))), bright: o.punch === false ? 1 : 1 + 0.45 * (1 - P(local, 0, 0.12)) });
  img.style.transformOrigin = o.origin || "50% 50%";
  img.style.transform = `translate(${(o.x ? lerp(o.x[0], o.x[1], local / dur) : 0).toFixed(2)}px,${(o.y ? lerp(o.y[0], o.y[1], local / dur) : 0).toFixed(2)}px) scale(${s.toFixed(5)})`;
}

function hook(t) {
  const L = $("#hook");
  if (t > 3.7) { show(L, false); return; }
  show(L, true);
  const out = E.inOutCubic(P(t, 3.36, 3.62));
  css(L, { o: 1 - out, s: 1 + 0.08 * out, blur: 10 * out });
  const c = TL.hookCuts;
  shot($("#hA"), t, c[0], c[1], { video: 0.25, k: [1.05, 1.12], punch: false });
  shot($("#hB"), t, c[1], c[2], { k: [1.16, 1.23] });
  shot($("#hC"), t, c[2], c[3], { k: [1.14, 1.21] });
  shot($("#hD"), t, c[3], c[4], { k: [1.14, 1.21] });
  shot($("#hE"), t, c[4], 3.7, { video: 2.7, k: [1.04, 1.1] });
  for (const w of hookW1) popWord(w.el, t, w.s - 0.04, hookW2a[0].s - 0.2);
  for (const w of [...hookW2a, ...hookW2b]) popWord(w.el, t, w.s - 0.04, 3.36);
}

function ui(t) {
  const L = $("#ui");
  const [a] = TL.scenes.ui;
  if (t < a - 0.05 || t > TL.ui.zoom + 0.45) { show(L, false); show($("#zoomShot"), false); return; }
  show(L, true);
  const zoom = E.inOutCubic(P(t, TL.ui.zoom, TL.ui.zoom + 0.36));
  const enter = E.outCubic(P(t, a, a + 0.5));

  // headline: "Type an idea." then "Vueio makes the rest."
  const h1in = E.outCubic(P(t, a + 0.12, a + 0.45)), h1out = E.inCubic(P(t, TL.ui.click + 0.05, TL.ui.click + 0.25));
  css($("#uiHead1"), { o: h1in * (1 - h1out), y: lerp(40, 0, h1in) - 30 * h1out, blur: 8 * (1 - h1in) });
  const h2in = E.outCubic(P(t, TL.ui.click + 0.2, TL.ui.click + 0.5));
  css($("#uiHead2"), { o: h2in * (1 - zoom), y: lerp(40, 0, h2in), blur: 8 * (1 - h2in) });

  const card = $("#card");
  css(card, { o: enter * (1 - E.outCubic(P(t, TL.ui.zoom + 0.06, TL.ui.zoom + 0.3))), y: lerp(150, 0, enter), s: lerp(0.95, 1, enter) * (1 + 0.04 * zoom), blur: 10 * (1 - enter) + 14 * zoom });

  // typing
  const focus = P(t, a + 0.2, a + 0.35);
  $("#box").style.borderColor = `rgba(${Math.round(lerp(255, 62, focus))},${Math.round(lerp(255, 240, focus))},${Math.round(lerp(255, 168, focus))},${lerp(0.12, 0.55, focus).toFixed(3)})`;
  $("#box").style.boxShadow = `0 0 0 ${(7 * focus).toFixed(1)}px rgba(62,240,168,${(0.1 * focus).toFixed(3)})`;
  const n = typeTimes.filter((x) => x <= t).length;
  $("#typed").textContent = TL.idea.slice(0, n);
  $("#ph").style.display = t < TL.ui.typeStart ? "inline" : "none";
  const typing = t >= TL.ui.typeStart - 0.05 && t <= TL.ui.typeEnd + 0.05;
  const blinkOn = typing || Math.floor((t - a) / 0.45) % 2 === 0;
  $("#caret").style.opacity = blinkOn && t < TL.ui.click && focus > 0 ? "1" : "0";

  // cursor and click
  const click = TL.ui.click;
  const mv = E.inOutCubic(P(t, click - 0.4, click - 0.04));
  const cx = lerp(930, 640, mv), cy = lerp(1790, 1308, mv); // to the button (card top 640 + 668)
  const press = P(t, click - 0.02, click + 0.06) * (1 - P(t, click + 0.08, click + 0.2));
  const cur = $("#cursor");
  cur.style.left = `${(cx - 13).toFixed(1)}px`;
  cur.style.top = `${(cy - 6.5).toFixed(1)}px`;
  css(cur, { o: P(t, click - 0.42, click - 0.3) * (1 - P(t, click + 0.3, click + 0.5)), s: 1 - 0.14 * press, x: 30 * P(t, click + 0.3, click + 0.5), y: 40 * P(t, click + 0.3, click + 0.5) });
  css($("#btn"), { s: 1 - 0.035 * press });
  const ring = P(t, click, click + 0.5);
  css($("#btnRing"), { o: ring > 0 && ring < 1 ? 0.9 * (1 - ring) : 0, s: 1 + 0.1 * E.outCubic(ring) });

  // the form gives way to progress
  const swap = E.inOutCubic(P(t, click + 0.15, click + 0.4));
  css($("#form"), { o: 1 - swap, y: -24 * swap });
  const pin = E.outCubic(P(t, click + 0.22, click + 0.48));
  css($("#prog"), { o: pin, y: lerp(24, 0, pin) });
  // the bar fills a fifth per finished step, so it reads true against the checkmarks
  const marks = [click + 0.25, ...ticks];
  let pct = 0;
  for (let i = 0; i < 5; i++) pct += 0.2 * E.inOutSine(P(t, marks[i], marks[i + 1]));
  $("#prog .fill").style.width = `${(pct * 100).toFixed(2)}%`;
  $("#prog .pct").textContent = `${Math.round(pct * 100)}%`;
  const dots = Math.floor((t * 3) % 4);
  $("#prog .status").textContent = pct >= 1 ? "Your video is ready" : `Making your video${".".repeat(dots)}`;

  rows.forEach((r, i) => {
    const rin = E.outCubic(P(t, click + 0.3 + i * 0.06, click + 0.55 + i * 0.06));
    css(r.el, { o: rin, x: lerp(-24, 0, rin) });
    const d = ticks[i];
    const done = P(t, d, d + 0.26);
    r.arc.setAttribute("transform", `rotate(${((t * 420) % 360).toFixed(1)} 28 28)`);
    r.arc.style.opacity = done > 0 ? "0" : "1";
    const s = done > 0 ? E.outBack(done, 2.4) : 0;
    r.done.setAttribute("transform", `translate(28 28) scale(${Math.max(0.001, s).toFixed(4)}) translate(-28 -28)`);
    const din = E.outCubic(P(t, d + 0.05, d + 0.3));
    css(r.det, { o: din, x: lerp(30, 0, din) });
    r.thumbs.forEach((th, j) => { const u = E.outBack(P(t, d + 0.05 + j * 0.08, d + 0.3 + j * 0.08), 2); css(th, { o: P(t, d + 0.05 + j * 0.08, d + 0.15 + j * 0.08), s: lerp(0.5, 1, u) }); });
  });
  $$("#vbars i").forEach((b, i) => { const live = P(t, ticks[2], ticks[2] + 0.2); b.style.height = `${(8 + live * (10 + 32 * Math.abs(Math.sin(t * 9.5 + i * 0.9) * Math.sin(t * 3.1 + i * 1.7)))).toFixed(1)}px`; });
  $$("#mbars i").forEach((b, i) => { const live = P(t, ticks[3], ticks[3] + 0.2); b.style.height = `${(8 + live * (8 + 34 * Math.abs(Math.sin(t * 7.3 + i * 1.3)))).toFixed(1)}px`; });

  // the first picture grows into the finished video
  const zs = $("#zoomShot");
  if (t >= TL.ui.zoom && t < TL.ui.zoom + 0.45) {
    const th = rows[1].thumbs[0].getBoundingClientRect();
    show(zs, true);
    zs.style.left = `${lerp(th.left, 0, zoom).toFixed(2)}px`;
    zs.style.top = `${lerp(th.top, 0, zoom).toFixed(2)}px`;
    zs.style.width = `${lerp(th.width, W, zoom).toFixed(2)}px`;
    zs.style.height = `${lerp(th.height, H, zoom).toFixed(2)}px`;
    zs.style.borderRadius = `${lerp(9, 0, zoom).toFixed(2)}px`;
    css(zs, { o: 1 });
  } else show(zs, false);
}

function story(t) {
  const L = $("#story");
  const [a, b] = TL.scenes.story;
  const z = TL.ui.zoom + 0.36;
  if (t < z - 0.001 || t > b + 0.3) { show(L, false); return; }
  show(L, true);
  const out = E.inOutCubic(P(t, b - 0.06, b + 0.22));
  css(L, { x: -W * out, blur: 8 * Math.sin(Math.PI * out) });
  const c = TL.storyCuts;
  shot($("#sA"), t, z, c[1] + 0.25, { k: [1.0, 1.1], y: [0, -40], punch: false });
  shot($("#sB"), t, c[1] - 0.2, c[2] + 0.25, { k: [1.15, 1.03], x: [24, -10], punch: false, fadeIn: 0.42 });
  shot($("#sC"), t, c[2] - 0.2, b + 0.3, { k: [1.03, 1.16], y: [0, 26], origin: "50% 62%", punch: false, fadeIn: 0.42 });

  const ui = E.outCubic(P(t, z, z + 0.3));
  css($("#player"), { o: ui, y: lerp(-20, 0, ui) });
  $("#player .fill").style.width = `${(P(t, z, b) * 100).toFixed(2)}%`;
  const secs = Math.floor(Math.max(0, t - z));
  $("#player .time").textContent = `0:${String(secs).padStart(2, "0")} / 0:${String(Math.ceil(b - z)).padStart(2, "0")}`;

  for (const ch of capChunks) {
    const live = t >= ch.from && t <= ch.to + 0.1;
    show(ch.el, live);
    if (!live) continue;
    const u = E.outBack(P(t, ch.from, ch.from + 0.2), 1.6);
    const x = P(t, ch.to, ch.to + 0.1);
    css(ch.el, { o: P(t, ch.from, ch.from + 0.1) * (1 - x), s: lerp(0.9, 1, u), y: lerp(20, 0, u) });
    for (const w of ch.words) {
      const active = t >= w.s - 0.03 && t < w.e + 0.04;
      w.el.style.color = active ? "#7dfcc6" : t >= w.s ? "#ffffff" : "rgba(255,255,255,.5)";
      w.el.style.transform = active ? "scale(1.04)" : "";
    }
  }
}

function chars(t) {
  const L = $("#chars");
  const [a, b] = TL.scenes.chars;
  if (t < a - 0.1 || t >= b) { show(L, false); return; }
  show(L, true);
  const enter = E.inOutCubic(P(t, a - 0.06, a + 0.22));
  css(L, { x: W * (1 - enter) });

  const s1 = E.outCubic(P(t, word("a4", 0).s - 0.02, word("a4", 0).s + 0.3));
  css($("#chH1"), { o: s1, y: lerp(40, 0, s1), blur: 8 * (1 - s1) });
  const at2 = word("a4", 6).s - 0.08;
  const s2 = E.outCubic(P(t, at2, at2 + 0.3));
  css($("#chH2"), { o: s2, y: lerp(40, 0, s2), blur: 8 * (1 - s2) });

  // the character, then three scenes with the same face
  const ref = $("#ref");
  const rin = E.outCubic(P(t, a + 0.05, a + 0.45));
  const mv = E.inOutCubic(P(t, a + 0.62, a + 1.08));
  const big = { x: 280, y: 560, w: 520, h: 924 }, small = { x: 425, y: 518, w: 230, h: 409 };
  ref.style.left = `${lerp(big.x, small.x, mv)}px`;
  ref.style.top = `${lerp(big.y, small.y, mv)}px`;
  ref.style.width = `${lerp(big.w, small.w, mv)}px`;
  ref.style.height = `${lerp(big.h, small.h, mv)}px`;
  css(ref, { o: rin, y: lerp(60, 0, rin), s: lerp(0.92, 1, rin) });

  const cards = [
    ["#k1", 282, 1290, -7, 0.0],
    ["#k2", 540, 1250, 0, 0.2],
    ["#k3", 798, 1290, 7, 0.4],
  ];
  for (const [id, cx, cy, rot, d] of cards) {
    const el = $(id);
    const t0 = a + 0.85 + d;
    const u = E.outCubic(P(t, t0, t0 + 0.5));
    const wob = Math.sin(P(t, t0, t0 + 0.7) * Math.PI * 1.5) * (1 - P(t, t0, t0 + 0.7)) * 6;
    el.style.left = `${cx - 165}px`;
    el.style.top = `${cy - 293.5}px`;
    el.style.width = "330px";
    el.style.height = "587px";
    css(el, { o: P(t, t0, t0 + 0.12), x: (1 - u) * 380 * Math.sign(rot || 1), y: (1 - u) * 520, r: lerp(rot * 3 + 18, rot, u) + wob });
    const ok = el.querySelector(".ok");
    const ku = P(t, t0 + 0.45, t0 + 0.7);
    css(ok, { o: P(t, t0 + 0.45, t0 + 0.52), s: Math.max(0.001, E.outBack(ku, 2.6)) });
  }
}

function film(t) {
  const L = $("#film");
  const [a, b] = TL.scenes.film;
  if (t < a || t > b + 0.15) { show(L, false); return; }
  show(L, true);
  const out = E.inOutCubic(P(t, b - 0.12, b + 0.12));
  css(L, { o: 1 - out, s: 1 + 0.06 * out, blur: 10 * out });
  const c = TL.filmCuts;
  shot($("#fA"), t, c[0], c[1], { video: 0.9, k: [1.08, 1.12] });
  shot($("#fB"), t, c[1], c[2], { video: 5.25, k: [1.06, 1.1] });
  shot($("#fC"), t, c[2], b + 0.15, { video: 3.55, k: [1.04, 1.1] });
  const bars = 236 * E.outCubic(P(t, a, a + 0.3));
  $("#barTop").style.height = $("#barBot").style.height = `${bars.toFixed(1)}px`;
  const ti = E.outCubic(P(t, a + 0.2, a + 0.6));
  css($("#filmTitle"), { o: ti });
  $("#filmTitle").style.letterSpacing = `${lerp(0.34, 0.2, ti).toFixed(3)}em`;
  const li = E.outCubic(P(t, word("a5", 0).s - 0.02, word("a5", 0).s + 0.3));
  css($("#filmLine"), { o: li, y: lerp(30, 0, li), blur: 6 * (1 - li) });
}

function auto(t) {
  const L = $("#auto");
  const [a, b] = TL.scenes.auto;
  if (t < a - 0.1 || t > b + 0.1) { show(L, false); return; }
  show(L, true);
  const out = E.inOutCubic(P(t, b - 0.16, b + 0.08));
  css(L, { o: 1 - out, s: 1 - 0.06 * out, blur: 8 * out });

  const h1 = E.outCubic(P(t, a + 0.05, a + 0.35));
  css($("#auH1"), { o: h1, y: lerp(40, 0, h1), blur: 8 * (1 - h1) });
  const at2 = word("a6", 3).s - 0.06;
  const h2 = E.outCubic(P(t, at2, at2 + 0.3));
  css($("#auH2"), { o: h2, y: lerp(40, 0, h2), blur: 8 * (1 - h2) });

  const ci = E.outCubic(P(t, a, a + 0.42));
  css($("#cal"), { o: ci, y: lerp(110, 0, ci), s: lerp(0.95, 1, ci) });
  const tog = E.inOutCubic(P(t, a + 0.3, a + 0.5));
  $("#cal .toggle i").style.transform = `translateX(${(38 * tog).toFixed(2)}px)`;
  $("#cal .toggle").style.background = tog > 0.5 ? "#3ef0a8" : "rgba(255,255,255,.16)";
  posts.forEach(({ p, w }, i) => {
    const t0 = a + 0.42 + i * 0.085;
    const u = P(t, t0, t0 + 0.34);
    css(p, { o: P(t, t0, t0 + 0.1), y: lerp(-70, 0, E.outBack(u, 1.4)), s: lerp(0.86, 1, E.outCubic(u)) });
    css(w, { o: P(t, t0 + 0.15, t0 + 0.35) });
  });
  nets.forEach((n, i) => {
    const t0 = a + 0.85 + i * 0.1;
    const u = P(t, t0, t0 + 0.34);
    css(n.el, { o: P(t, t0, t0 + 0.08), s: lerp(0.55, 1, E.outBack(u, 2)), y: lerp(30, 0, E.outCubic(u)) });
    css(n.ok, { s: Math.max(0.001, E.outBack(P(t, t0 + 0.16, t0 + 0.42), 2.6)) });
  });
}

function end(t) {
  const L = $("#end");
  const [a] = TL.scenes.end;
  if (t < a - 0.1) { show(L, false); return; }
  show(L, true);
  const g = P(t, a - 0.05, a + 0.4);
  css($("#endGlow"), { o: g * (0.82 + 0.18 * Math.sin(t * 2.3)), s: 0.9 + 0.1 * g + 0.03 * Math.sin(t * 1.7) });
  const lu = P(t, a, a + 0.55);
  css($("#endLogo"), { o: P(t, a, a + 0.12), s: lerp(0.3, 1, E.outBack(lu, 2.2)), r: lerp(-14, 0, E.outCubic(lu)) });
  $("#endLogo").style.boxShadow = `0 0 ${(60 + 30 * Math.sin(t * 2.6)).toFixed(1)}px rgba(62,240,168,${(0.35 + 0.1 * Math.sin(t * 2.6)).toFixed(3)})`;
  const path = $("#endLogo path.pulse");
  path.style.strokeDasharray = `${pulseLen}`;
  path.style.strokeDashoffset = `${(pulseLen * (1 - E.inOutCubic(P(t, a + 0.18, a + 0.78)))).toFixed(3)}`;
  const wu = E.outCubic(P(t, a + 0.28, a + 0.68));
  css($("#endWord"), { o: wu, y: lerp(44, 0, wu), blur: 10 * (1 - wu) });
  $("#endWord").style.letterSpacing = `${lerp(-0.07, -0.03, wu).toFixed(4)}em`;
  const tu = E.outCubic(P(t, a + 0.5, a + 0.88));
  css($("#endTag"), { o: tu, y: lerp(30, 0, tu) });
  const at = word("a7", 1).s - 0.08;
  const cu = P(t, at, at + 0.4);
  css($("#endCta"), { o: P(t, at, at + 0.1), s: lerp(0.7, 1, E.outBack(cu, 2)) });
  const pill = $("#endCta .pill");
  const sweep = (t0) => P(t, t0, t0 + 0.75);
  const sw = t < at + 1.6 ? sweep(at + 0.7) : sweep(at + 2.2);
  $("#endCta .shine").style.left = `${lerp(-160, pill.offsetWidth + 60, E.inOutSine(sw)).toFixed(1)}px`;
  const qu = E.outCubic(P(t, at + 0.15, at + 0.55));
  css($("#endQr"), { o: qu, s: lerp(0.88, 1, qu), y: lerp(30, 0, qu) });
  css($("#endScan"), { o: E.outCubic(P(t, at + 0.3, at + 0.65)) });
  const ku = E.outCubic(P(t, at + 0.35, at + 0.7));
  css($("#endLink"), { o: ku, y: lerp(20, 0, ku) });
  for (const s of sparks) {
    const life = t - a;
    const y = s.y - s.v * life;
    const tw = 0.5 + 0.5 * Math.sin(life * s.f * 3 + s.ph);
    css(s.el, { o: P(t, a + 0.1, a + 0.8) * tw * 0.75, x: s.x, y });
  }
}

function background(t) {
  const bg = $("#bg");
  const g1 = bg.querySelector(".g1"), g2 = bg.querySelector(".g2"), g3 = bg.querySelector(".g3");
  // the mint light follows the subject of each scene: the card, the cards, the calendar, the logo
  const ease = (from, to, a, b) => lerp(from, to, E.inOutCubic(P(t, a, b)));
  let gy = ease(760, 1000, 19.3, 19.9);
  if (t >= 25.4) gy = ease(1000, 880, 25.4, 25.9);
  if (t >= 27.85) gy = ease(880, 500, 27.85, 28.4);
  g1.style.transform = `translate(${(540 - 550 + 110 * Math.sin(t * 0.42)).toFixed(1)}px,${(gy - 550 + 70 * Math.cos(t * 0.37)).toFixed(1)}px)`;
  g2.style.transform = `translate(${(-260 + 90 * Math.sin(t * 0.31 + 1)).toFixed(1)}px,${(1300 + 80 * Math.cos(t * 0.29)).toFixed(1)}px)`;
  g3.style.transform = `translate(${(560 + 80 * Math.cos(t * 0.33)).toFixed(1)}px,${(-260 + 90 * Math.sin(t * 0.27 + 2)).toFixed(1)}px)`;
  bg.querySelector(".dots").style.transform = `translateY(${(-(t * 6) % 38).toFixed(2)}px)`;
}

function flash(t) {
  const hits = [[TL.scenes.film[0], 0.5, 0.14], [TL.scenes.end[0], 0.22, 0.25]];
  let o = 0;
  for (const [at, peak, d] of hits) if (t >= at && t < at + d) o = Math.max(o, peak * (1 - (t - at) / d));
  css($("#flash"), { o });
}

window.render = async (t) => {
  pending.length = 0;
  background(t);
  hook(t);
  ui(t);
  story(t);
  chars(t);
  film(t);
  auto(t);
  end(t);
  flash(t);
  await Promise.all(pending);
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  return t;
};
