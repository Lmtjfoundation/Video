// The cast. The pictures were made in Canva (public/media/cast); this file places and moves them.
// Every picture faces right. x, y is where the feet touch the ground; h is the height on screen.
import { C, TAU, line } from './stage.js';
const NAMES = ['pull-zuri', 'pull-lily', 'pull-mei', 'pull-andre', 'kick-1', 'kick-2', 'kick-3', 'kick-4', 'bike-lily', 'bike-andre', 'dog-tan', 'dog-spots', 'pup-1', 'pup-2', 'pup-3', 'pup-4', 'mouse', 'rabbit', 'hawk', 'grasshopper', 'longhorn', 'hatchling', 'orca', 'frog', 'heron', 'bass', 'raccoon', 'squirrel', 'woodpecker', 'giraffe', 'duck', 'bear', 'bat', 'monarch', 'bee', 'cricket', 'ladybug', 'dino-1', 'dino-2', 'dino-3', 'dino-4', 'mateo', 'zuri', 'lily', 'mei', 'andre'];
let ctx; const img = {};
export const loadCast = async c => { ctx = c; ctx.imageSmoothingQuality = 'high'; await Promise.all(NAMES.map(async n => { const i = new Image(); i.src = `/public/media/cast/${n}.webp`; await i.decode(); img[n] = i; })); };

/** Draw one picture. dir -1 flips it, sx and sy stretch it from the feet, r leans it, ax is the point (0 to 1) that stays at x. */
export function cast(name, x, y, h, { dir = 1, r = 0, sx = 1, sy = 1, ax = 0.5, ay = 1, shadow = 0 } = {}) {
  const i = img[name], w = h * i.width / i.height;
  if (shadow) { ctx.beginPath(); ctx.ellipse(x, y, w * shadow, h * 0.035, 0, 0, TAU); ctx.fillStyle = '#14213d2b'; ctx.fill(); }
  ctx.save(); ctx.translate(x, y); ctx.rotate(r); ctx.scale(dir * sx, sy); ctx.drawImage(i, -w * ax, -h * ay, w, h); ctx.restore();
}
/** The kick: ready, wind up, kick, then wave. `t` counts from the moment the foot meets the ball. */
export function kicker(x, y, h, t) {
  const pose = t < -0.75 ? 'kick-1' : t < -0.08 ? 'kick-2' : t < 0.75 ? 'kick-3' : t < 2 ? 'kick-1' : 'kick-4';
  // the poses have different widths, so each is held at the standing foot
  const foot = { 'kick-1': 0.3, 'kick-2': 0.72, 'kick-3': 0.47, 'kick-4': 0.3 }[pose], breathe = Math.sin(t * 3) * 0.008, size = { 'kick-1': 1, 'kick-2': 0.955, 'kick-3': 0.96, 'kick-4': 0.985 }[pose];
  cast(pose, x, y, h * size, { ax: foot, sy: 1 + breathe, r: pose === 'kick-2' ? 0.05 * (t + 0.4) : 0 });
}
/** A bicycle rider. The spokes turn with `roll`, the wheel angle. */
export function rider(who, x, y, h, roll, t) {
  const n = `bike-${who}`, i = img[n], w = h * i.width / i.height, k = w / i.width, wheels = who === 'lily' ? [[250, 958, 190], [1026, 958, 190]] : [[250, 890, 190], [1014, 890, 190]], bob = Math.sin(t * 7) * h * 0.003;
  ctx.beginPath(); ctx.ellipse(x, y, w * 0.46, h * 0.025, 0, 0, TAU); ctx.fillStyle = '#14213d33'; ctx.fill();
  for (const [wx, wy, wr] of wheels) for (let q = 0; q < 6; q++) { const a = roll + q * Math.PI / 6, cx = x - w / 2 + wx * k, cy = y - h + wy * k, r = wr * k; line(cx - Math.cos(a) * r, cy - Math.sin(a) * r, cx + Math.cos(a) * r, cy + Math.sin(a) * r, '#c9d3df', 2); }
  cast(n, x, y + bob, h);
}
export const hawk = (x, y, h, t = 0) => cast('hawk', x, y + Math.sin(t * 2.4) * h * 0.03, h, { ay: 0.5, sx: 1 + Math.sin(t * 2.4) * 0.035, sy: 1 - Math.sin(t * 2.4) * 0.03 });
/** A four-legged animal that breathes a little. */
export const animal = (name, x, y, h, t = 0, o = {}) => cast(name, x, y, h, { sy: 1 + Math.sin(t * 2.2) * 0.008, shadow: 0.36, ...o });
/** The walking dinosaur: four drawings make one full stride. */
export const theropod = (x, y, h, step) => { const n = Math.floor(((step % 4) + 4) % 4), b = Math.abs(Math.sin(step * Math.PI / 2)) * h * 0.02; cast(`dino-${n + 1}`, x, y - b, h, { shadow: 0.3 }); };
