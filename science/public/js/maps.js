// A turning globe and an outline of Texas, for the videos and the activities. Shapes are simplified.
import { at, circ, clip, grad, poly, C, TAU } from './stage.js';
const RAW = [
  [-168, 66, -156, 71, -128, 70, -110, 68, -95, 72, -82, 68, -94, 60, -92, 57, -82, 55, -79, 52, -78, 60, -70, 61, -64, 59, -56, 52, -66, 50, -65, 45, -70, 42, -76, 36, -81, 31, -80, 25, -83, 29, -90, 30, -97, 27, -97, 22, -94, 18, -88, 21, -88, 16, -83, 14, -82, 9, -78, 8, -85, 10, -92, 14, -105, 20, -112, 25, -115, 30, -118, 34, -124, 40, -124, 48, -135, 58, -150, 60, -160, 56, -165, 60],
  [-78, 8, -72, 12, -62, 10, -51, 4, -44, -2, -35, -6, -39, -15, -41, -22, -48, -27, -54, -34, -58, -38, -65, -42, -68, -52, -72, -53, -74, -45, -71, -30, -70, -18, -77, -12, -81, -5, -80, 1],
  [-17, 15, -16, 24, -9, 32, -5, 36, 10, 37, 11, 33, 20, 31, 32, 31, 35, 27, 43, 12, 51, 12, 41, -2, 40, -12, 35, -22, 28, -33, 18, -34, 14, -22, 12, -6, 9, 4, -5, 5, -12, 8],
  [-9, 37, -9, 43, -1, 44, -4, 48, 4, 52, 9, 55, 12, 54, 20, 55, 24, 59, 18, 60, 12, 56, 5, 59, 6, 62, 14, 67, 25, 71, 40, 67, 60, 69, 70, 73, 90, 75, 105, 78, 115, 74, 140, 73, 160, 70, 179, 68, 178, 63, 163, 60, 157, 51, 155, 58, 142, 59, 135, 54, 141, 48, 130, 42, 127, 35, 125, 39, 121, 38, 122, 31, 118, 24, 109, 20, 106, 10, 100, 13, 103, 2, 99, 8, 94, 17, 89, 22, 80, 15, 77, 8, 73, 17, 70, 22, 60, 25, 57, 25, 59, 22, 52, 16, 43, 13, 39, 21, 35, 28, 35, 32, 36, 36, 28, 36, 26, 40, 40, 41, 35, 45, 30, 46, 28, 42, 23, 40, 22, 37, 19, 41, 13, 45, 18, 40, 15, 38, 12, 42, 4, 43, 0, 40, -2, 37],
  [114, -22, 122, -18, 130, -12, 136, -12, 136, -16, 141, -17, 142, -11, 146, -19, 153, -26, 150, -37, 144, -38, 138, -35, 131, -32, 118, -35, 115, -33],
  [-55, 60, -43, 60, -22, 70, -18, 80, -35, 83, -60, 82, -68, 76, -55, 70], [44, -25, 50, -16, 47, -25], [130, 32, 136, 34, 141, 36, 141, 42, 139, 38, 133, 35], [-5, 50, 1, 52, -2, 57, -6, 58, -4, 54],
  [109, 1, 117, 6, 118, 1, 115, -4, 110, -2], [95, 5, 104, -3, 106, -6, 101, -2], [173, -35, 178, -38, 168, -47, 171, -42], [...Array(24)].flatMap((_, i) => [-180 + i * 15, -70 + (i % 5) * 1.5]),
];
const LAND = RAW.map(a => { const out = []; for (let i = 0; i < a.length; i += 2) { const j = (i + 2) % a.length; let dx = a[j] - a[i]; if (dx > 180) dx -= 360; if (dx < -180) dx += 360; const dy = a[j + 1] - a[i + 1], n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 5)); for (let k = 0; k < n; k++) out.push([a[i] + dx * k / n, a[i + 1] + dy * k / n]); } return out; });
const D = Math.PI / 180;
/** Where a place is on a globe drawn at x, y with radius r. `lon` and `lat` are the point that faces you. The third number is above 0 when the place is on the near side. */
export const onGlobe = (x, y, r, { lon = -98, lat = 0 }, L, B) => { const l = (L - lon) * D, b = B * D, p = lat * D; return [x + r * Math.cos(b) * Math.sin(l), y - r * (Math.cos(p) * Math.sin(b) - Math.sin(p) * Math.cos(b) * Math.cos(l)), Math.sin(p) * Math.sin(b) + Math.cos(p) * Math.cos(b) * Math.cos(l)]; };
/** Earth. `sun` is the direction the light comes from, in radians on the screen (0 is the right side). Leave it out for full light. */
export const globe = (x, y, r, { lon = -98, lat = 0, sun = null } = {}) => {
  circ(x, y, r, grad(x - r, y - r, x + r, y + r, '#5bb6ee', '#1f6fb2'));
  clip(c => c.arc(x, y, r, 0, TAU), () => {
    for (const shape of LAND) { let seen = false; const pts = shape.map(([L, B]) => { const [a, b, z] = onGlobe(x, y, r, { lon, lat }, L, B); if (z > 0) { seen = true; return [a, b]; } const h = Math.hypot(a - x, b - y) || 1; return [x + (a - x) / h * r * 1.02, y + (b - y) / h * r * 1.02]; }); if (seen) poly(pts, '#62b36a', '#3f8f52', Math.max(1.5, r * 0.012)); }
    if (sun != null) at(x, y, () => { const c = '#070d22'; for (let i = 0; i < 6; i++) poly([[-r * 1.1, -r * 1.1], [r * (0.05 - i * 0.022), -r * 1.1], [r * (0.05 - i * 0.022), r * 1.1], [-r * 1.1, r * 1.1]], c + '30'); }, { r: sun });
  });
  circ(x, y, r, null, '#ffffff55', Math.max(2, r * 0.02));
};
const TX = [-106.6, 32, -103.06, 32, -103.04, 36.5, -100, 36.5, -100, 34.56, -99.2, 34.3, -98.1, 34.1, -97.2, 33.8, -96.5, 33.8, -95.2, 33.9, -94.5, 33.6, -94.04, 33.55, -94.04, 31.99, -93.8, 31.6, -93.55, 31.1, -93.7, 30.3, -93.85, 29.7, -94.7, 29.35, -95.3, 28.9, -96.4, 28.35, -97.15, 27.6, -97.4, 26.8, -97.15, 25.95, -97.6, 25.9, -98.3, 26.1, -99.1, 26.4, -99.5, 27.5, -100.3, 28.3, -100.7, 29.1, -101.4, 29.77, -102.3, 29.87, -102.7, 29.7, -102.9, 29.2, -103.15, 28.97, -104, 29.3, -104.5, 29.65, -104.9, 30.6, -106, 31.4, -106.5, 31.75];
/** A place on the Texas map. The map is centered at x, y and is h pixels tall. */
export const inTexas = (x, y, h, L, B) => [x + (L + 100.1) * 0.857 * h / 10.6, y - (B - 31.2) * h / 10.6];
export const texas = (x, y, h, fill = '#f3dcae', edge = C.brown, lw = 6) => { const p = []; for (let i = 0; i < TX.length; i += 2) p.push(inTexas(x, y, h, TX[i], TX[i + 1])); poly(p, fill, edge, lw); };
