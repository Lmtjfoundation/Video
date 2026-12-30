// A quiet music bed: slow warm chords, a sparse plucked tune, and a small chime at each new scene.
const RATE = 48000, midi = n => 440 * 2 ** ((n - 69) / 12);
const KEYS = { matter: 57, force: 60, earth: 55, life: 62 };
const CHORDS = [[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 16], [7, 11, 14, 17]];
const TUNE = [16, null, 19, 23, null, 21, null, null, 19, null, 16, null, 14, 16, null, null];

export function bed(duration, starts, strand, seed = 1) {
  const n = Math.ceil(duration * RATE), L = new Float32Array(n), R = new Float32Array(n), root = KEYS[strand], bar = 4;
  const add = (t0, len, f, gain, pan, shape, parts) => {
    const a = Math.floor(t0 * RATE), b = Math.min(n, a + Math.floor(len * RATE));
    for (let i = Math.max(0, a); i < b; i++) {
      const t = (i - a) / RATE, e = shape(t, len) * gain; let v = 0;
      for (const [m, g] of parts) v += g * Math.sin(2 * Math.PI * f * m * t);
      L[i] += v * e * (1 - pan); R[i] += v * e * (1 + pan);
    }
  };
  const swell = (t, len) => Math.min(1, t / 1.2, (len - t) / 1.4), pluck = t => Math.min(1, t / 0.006) * Math.exp(-t * 3.2);
  for (let k = 0; k * bar < duration; k++) {
    const c = CHORDS[(k + seed) % 4];
    c.forEach((x, i) => { const f = midi(root + x); add(k * bar, bar + 1.4, f, 0.035, (i - 1.5) * 0.3, swell, [[1, 1], [2, 0.18], [1.003, 0.7]]); });
    add(k * bar, bar + 0.5, midi(root + c[0] - 12), 0.05, 0, swell, [[1, 1], [2, 0.25]]);
    for (let s = 0; s < 8; s++) { const x = TUNE[(s + k * 5 + seed * 3) % 16]; if (x != null) add(k * bar + s * bar / 8, 1.4, midi(root + x), 0.028, s % 2 ? 0.35 : -0.35, pluck, [[1, 1], [2, 0.4], [3, 0.12]]); }
  }
  for (const s of starts) [0, 4, 7, 12].forEach((x, i) => add(s + i * 0.075, 1.6, midi(root + 24 + x), 0.05, (i - 1.5) * 0.25, pluck, [[1, 1], [2.76, 0.22]]));
  const out = Buffer.alloc(n * 8);
  for (let i = 0; i < n; i++) { const t = i / RATE, e = Math.min(1, t / 1.5, (duration - t) / 2.5); out.writeFloatLE(L[i] * e, i * 8); out.writeFloatLE(R[i] * e, i * 8 + 4); }
  return out; // 48 kHz stereo 32-bit float
}
