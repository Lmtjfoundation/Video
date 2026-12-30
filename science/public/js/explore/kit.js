// Shared by every grade's activities: pictures, labels and the drawing kit.
import * as S from '../stage.js';
export { S }; export { button, chime, fill, h, icon, say } from '../ui.js';
const pics = {}; export const pic = n => (pics[n] ??= Object.assign(new Image(), { src: `/media/cast/${n}.webp` }));
export const img = (g, n, x, y, hh, { dir = 1, ay = 1, a = 1 } = {}) => { const i = pic(n); if (!i.naturalWidth) return; const w = hh * i.naturalWidth / i.naturalHeight; g.save(); g.globalAlpha *= a; g.translate(x, y); g.scale(dir, 1); g.drawImage(i, -w / 2, -hh * ay, w, hh); g.restore(); };
export const label = (s, x, y, o = {}) => S.tag(s, x, y, 9, 0, { size: 38, ...o });
