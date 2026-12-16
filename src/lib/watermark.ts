import "server-only";
import { promises as fs } from "fs";
import os from "os";
import path from "path";
import sharp, { type Sharp } from "sharp";
import { appHost } from "./app-url";
import { getUser, type User } from "./auth";
import { planById } from "./plans";
import { runCmd } from "./proc";

/**
 * Vueio's watermark. Every video and picture Vueio makes for someone on Free, Creator or Pro is handed out (played,
 * downloaded, posted) with a small "Made with Vueio" badge that carries the app's address, and videos end on a short
 * Vueio end card: the ad that sells Vueio wherever the video is shared. Unlimited, the top plan, gets clean files.
 *
 * The clean original is always kept: Vueio's own tools read it (a watermarked picture never ends up inside the next
 * video), and upgrading to Unlimited serves it in place of the watermarked copy for everything already made.
 * Files made while the owner was on Unlimited have no watermarked copy, so they stay clean.
 */

const FONTS = path.join(process.cwd(), "assets", "fonts");
const FACE = {
  bold: { file: path.join(FONTS, "Poppins-Bold.ttf"), family: "Poppins Bold" },
  medium: { file: path.join(FONTS, "Poppins-Medium.ttf"), family: "Poppins Medium" },
  regular: { file: path.join(FONTS, "Poppins-Regular.ttf"), family: "Poppins" },
} as const;
/** The end card's sound: a short whoosh into a bell chord, synthesised by scripts/make-end-sting.py. */
export const END_STING = path.join(process.cwd(), "assets", "brand", "vueio-end-sting.flac");

const INK = "#07080b";
const MINT_LIGHT = "#7dfcc6";
const MINT = "#3ef0a8";
const MINT_DEEP = "#16d68c";
/** The pulse line in the app's logo (the "activity" icon the app shell draws). */
const PULSE = "M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2";

export const WATERMARK_LINE = "Made with Vueio";
export const END_CARD_COPY = { kicker: "MADE WITH", wordmark: "Vueio", tagline: "Turn any idea into a finished video.", cta: "Start free" } as const;
/** How long the end card plays (seconds), including the cross-fade from the video's last frame. */
export const END_CARD_SECONDS = 3.2;
const CROSSFADE = 0.35;
/** The badge's opacity over the picture. */
const BADGE_OPACITY = 0.92;

/* ─────────────── Who gets clean files ─────────────── */

/**
 * True when this account's videos and pictures carry no watermark: the top plan (Unlimited), admins and staff.
 * No account at all (the shared Library, system files) is never watermarked either. VUEIO_WATERMARK=off turns the
 * watermark off for everyone.
 */
export function watermarkFree(u: Pick<User, "role" | "plan" | "staff"> | null | undefined): boolean {
  if ((process.env.VUEIO_WATERMARK ?? "").toLowerCase() === "off") return true;
  if (!u) return true;
  if (u.role === "admin" || u.staff) return true;
  return planById(u.plan).features.noWatermark;
}

export async function ownerWatermarkFree(owner: string): Promise<boolean> {
  if ((process.env.VUEIO_WATERMARK ?? "").toLowerCase() === "off") return true;
  return watermarkFree(await getUser(owner));
}

/** File types Vueio watermarks: its MP4s, its transparent overlay MOVs (badge only) and its pictures. */
export const brandable = (mime: string) => ["video/mp4", "video/quicktime", "image/png", "image/jpeg", "image/webp"].includes(mime);

/* ─────────────── Layout (pure: unit tested) ─────────────── */

export type Corner = "top-left" | "top-right" | "bottom-left";

/** Size of one design pixel: everything is drawn for a 1080-pixel short side and scaled from there. */
export const brandUnit = (w: number, h: number) => Math.min(4, Math.max(0.4, Math.min(w, h) / 1080));

/**
 * Where the badge sits. Vertical videos: top left, below the bar TikTok, Reels and Shorts draw at the top and clear of
 * the buttons down the right side and the caption at the bottom. Other videos: top right, where TV channels put their
 * logo (YouTube keeps the bottom right for the channel's own watermark). Pictures: bottom left, clear of the length
 * stamp YouTube puts on thumbnails.
 */
export function badgeCorner(w: number, h: number, kind: "video" | "image"): Corner {
  if (kind === "image") return "bottom-left";
  return h >= w * 1.15 ? "top-left" : "top-right";
}

export function badgePosition(w: number, h: number, bw: number, bh: number, kind: "video" | "image"): { x: number; y: number; corner: Corner } {
  const corner = badgeCorner(w, h, kind);
  const m = Math.round(Math.min(w, h) * (kind === "image" ? 0.035 : 0.04));
  let x: number;
  let y: number;
  if (corner === "top-left") {
    x = Math.round(w * 0.045);
    y = Math.round(h * 0.085);
  } else if (corner === "top-right") {
    x = w - bw - m;
    y = m;
  } else {
    x = m;
    y = h - bh - m;
  }
  const clamp = (v: number, max: number) => Math.max(0, Math.min(Math.max(0, max), v));
  return { x: clamp(x, w - bw), y: clamp(y, h - bh), corner };
}

/** Ease-out (cubic) rise for an end-card layer, as an ffmpeg expression of the frame time `t` (single-quote it). */
export function riseExpr(y: number, rise: number, start: number, dur: number) {
  return `${y}+${rise}*pow(1-clip((t-${start.toFixed(3)})/${dur.toFixed(3)},0,1),3)`;
}

/* ─────────────── Drawing (sharp) ─────────────── */

export interface Sprite {
  input: Buffer;
  width: number;
  height: number;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!);
const px = (n: number) => Math.max(1, Math.round(n));

async function sprite(img: Sharp): Promise<Sprite> {
  const { data, info } = await img.png().toBuffer({ resolveWithObject: true });
  return { input: data, width: info.width, height: info.height };
}

/** One line of text in Vueio's typeface (Poppins, bundled in assets/fonts), cropped to its ink. */
async function textLine(s: string, face: keyof typeof FACE, size: number, color: string, o: { alpha?: number; tracking?: number } = {}): Promise<Sprite> {
  const alpha = o.alpha !== undefined && o.alpha < 1 ? ` fgalpha="${Math.max(1, Math.round(o.alpha * 65535))}"` : "";
  const spacing = o.tracking ? ` letter_spacing="${Math.round(o.tracking * size * 1024)}"` : "";
  return sprite(sharp({ text: { text: `<span foreground="${color}"${alpha}${spacing}>${esc(s)}</span>`, font: `${FACE[face].family} ${px(size)}`, fontfile: FACE[face].file, rgba: true, dpi: 72 } }));
}

/** The app icon: a rounded mint tile with the pulse line, optionally with a soft glow around it (`glow` pixels). */
async function logoTile(size: number, glow = 0): Promise<Sprite> {
  const s = px(size);
  const g = Math.round(glow);
  const r = (s * 0.26).toFixed(2);
  const icon = s * 0.5556;
  const off = (s - icon) / 2 + g;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${s + 2 * g}" height="${s + 2 * g}">
  <defs>
    <linearGradient id="t" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${MINT_LIGHT}"/><stop offset="1" stop-color="${MINT_DEEP}"/></linearGradient>
    <filter id="g" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${(g / 2.6).toFixed(2)}"/></filter>
  </defs>
  ${g ? `<rect x="${g}" y="${g}" width="${s}" height="${s}" rx="${r}" fill="${MINT}" fill-opacity="0.55" filter="url(#g)"/>` : ""}
  <rect x="${g}" y="${g}" width="${s}" height="${s}" rx="${r}" fill="url(#t)"/>
  <rect x="${g + s * 0.04}" y="${g + s * 0.04}" width="${s * 0.92}" height="${s * 0.46}" rx="${r}" fill="#ffffff" fill-opacity="0.10"/>
  <g transform="translate(${off.toFixed(2)} ${off.toFixed(2)}) scale(${(icon / 24).toFixed(4)})"><path d="${PULSE}" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></g>
</svg>`;
  return sprite(sharp(Buffer.from(svg)));
}

/** Multiplies a sprite's alpha (sharp has no per-layer opacity). */
async function fade(s: Sprite, opacity: number): Promise<Sprite> {
  return sprite(sharp(s.input).ensureAlpha().linear([1, 1, 1, opacity], [0, 0, 0, 0]));
}

/**
 * The watermark badge at `unit` scale: the logo tile, "Made with Vueio" and the app's address on a dark glass pill.
 */
export async function badge(unit: number, host = appHost()): Promise<Sprite> {
  const u = unit;
  const tile = await logoTile(44 * u);
  const line1 = await textLine(WATERMARK_LINE, "bold", 23 * u, "#ffffff");
  const line2 = await textLine(host, "medium", 15 * u, "#e6ecf5", { alpha: 0.88 });
  const gapX = px(11 * u);
  const gapY = px(5 * u);
  const textW = Math.max(line1.width, line2.width);
  const textH = line1.height + gapY + line2.height;
  const innerH = Math.max(tile.height, textH);
  const padL = px(9 * u);
  const padR = px(15 * u);
  const padY = px(9 * u);
  const pillW = padL + tile.width + gapX + textW + padR;
  const pillH = innerH + 2 * padY;
  const sh = px(9 * u);
  const W = pillW + 2 * sh;
  const H = pillH + 2 * sh;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs><filter id="s" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="${(4.5 * u).toFixed(2)}"/></filter></defs>
  <rect x="${sh}" y="${sh + 2 * u}" width="${pillW}" height="${pillH}" rx="${(13 * u).toFixed(2)}" fill="#000000" fill-opacity="0.35" filter="url(#s)"/>
  <rect x="${sh}" y="${sh}" width="${pillW}" height="${pillH}" rx="${(13 * u).toFixed(2)}" fill="${INK}" fill-opacity="0.52" stroke="#ffffff" stroke-opacity="0.13" stroke-width="${Math.max(1, u).toFixed(2)}"/>
</svg>`;
  const x0 = sh + padL;
  const y0 = sh + padY;
  const tx = x0 + tile.width + gapX;
  const ty = y0 + Math.round((innerH - textH) / 2);
  const out = await sprite(
    sharp(Buffer.from(svg)).composite([
      { input: tile.input, left: x0, top: y0 + Math.round((innerH - tile.height) / 2) },
      { input: line1.input, left: tx, top: ty },
      { input: line2.input, left: tx, top: ty + line1.height + gapY },
    ]),
  );
  return fade(out, BADGE_OPACITY);
}

export interface CardLayer {
  sprite: Sprite;
  x: number;
  y: number;
  /** When it starts to appear (seconds into the end card) and how far it rises into place (pixels). */
  start: number;
  rise: number;
}

/** The end card's background: Vueio's ink with mint, blue and violet glows, a fine dot grid and a little grain. */
async function cardBackground(W: number, H: number, u: number, logoY: number): Promise<Buffer> {
  const big = Math.max(W, H);
  const step = 30 * u;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <radialGradient id="m" cx="${W / 2}" cy="${logoY}" r="${0.7 * big}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${MINT_DEEP}" stop-opacity="0.34"/><stop offset="0.38" stop-color="${MINT_DEEP}" stop-opacity="0.10"/><stop offset="1" stop-color="${MINT_DEEP}" stop-opacity="0"/></radialGradient>
    <radialGradient id="b" cx="${W * 0.08}" cy="${H * 0.96}" r="${0.55 * big}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#4078ff" stop-opacity="0.20"/><stop offset="1" stop-color="#4078ff" stop-opacity="0"/></radialGradient>
    <radialGradient id="v" cx="${W * 0.94}" cy="${H * 0.06}" r="${0.5 * big}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#965cff" stop-opacity="0.16"/><stop offset="1" stop-color="#965cff" stop-opacity="0"/></radialGradient>
    <pattern id="d" width="${step}" height="${step}" patternUnits="userSpaceOnUse"><circle cx="${step / 2}" cy="${step / 2}" r="${(1.15 * u).toFixed(2)}" fill="#ffffff" fill-opacity="0.055"/></pattern>
    <radialGradient id="e" cx="50%" cy="50%" r="75%"><stop offset="0.55" stop-color="#000000" stop-opacity="0"/><stop offset="1" stop-color="#000000" stop-opacity="0.55"/></radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="${INK}"/>
  <rect width="${W}" height="${H}" fill="url(#b)"/>
  <rect width="${W}" height="${H}" fill="url(#v)"/>
  <rect width="${W}" height="${H}" fill="url(#m)"/>
  <rect width="${W}" height="${H}" fill="url(#d)"/>
  <rect width="${W}" height="${H}" fill="url(#e)"/>
</svg>`;
  // Fine grain over the smooth glows, so they don't band once the video is compressed.
  const grain = await sharp({ create: { width: W, height: H, channels: 3, background: { r: 128, g: 128, b: 128 }, noise: { type: "gaussian", mean: 128, sigma: 40 } } })
    .greyscale()
    .linear(0.09, 128 * (1 - 0.09))
    .png()
    .toBuffer();
  return sharp(Buffer.from(svg)).composite([{ input: grain, blend: "soft-light" }]).png().toBuffer();
}

/** The call-to-action button: "Start free" on a mint capsule with a soft glow. */
async function ctaButton(u: number): Promise<Sprite> {
  const label = await textLine(END_CARD_COPY.cta, "bold", 34 * u, INK);
  const padX = px(46 * u);
  const padY = px(21 * u);
  const w = label.width + 2 * padX;
  const h = label.height + 2 * padY;
  const g = px(22 * u);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w + 2 * g}" height="${h + 2 * g}">
  <defs>
    <linearGradient id="c" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${MINT_LIGHT}"/><stop offset="1" stop-color="${MINT_DEEP}"/></linearGradient>
    <filter id="g" x="-40%" y="-80%" width="180%" height="260%"><feGaussianBlur stdDeviation="${(g / 2.4).toFixed(2)}"/></filter>
  </defs>
  <rect x="${g}" y="${g + 3 * u}" width="${w}" height="${h}" rx="${h / 2}" fill="${MINT}" fill-opacity="0.45" filter="url(#g)"/>
  <rect x="${g}" y="${g}" width="${w}" height="${h}" rx="${h / 2}" fill="url(#c)"/>
  <rect x="${g + 2 * u}" y="${g + 2 * u}" width="${w - 4 * u}" height="${h * 0.48}" rx="${h / 2.2}" fill="#ffffff" fill-opacity="0.16"/>
</svg>`;
  return sprite(sharp(Buffer.from(svg)).composite([{ input: label.input, left: g + padX, top: g + padY }]));
}

/**
 * Everything on the end card for a W×H video: the background and each layer with where it lands and when it appears
 * (a staggered fade-up: logo, "MADE WITH", the wordmark, the tagline, the button, the address).
 */
export async function endCard(W: number, H: number, host = appHost()): Promise<{ background: Buffer; layers: CardLayer[] }> {
  const u = brandUnit(W, H);
  const glow = px(26 * u);
  const tileSize = 168 * u;
  const tile = await logoTile(tileSize, glow);
  const kicker = await textLine(END_CARD_COPY.kicker, "medium", 25 * u, MINT_LIGHT, { tracking: 0.32 });
  const word = await textLine(END_CARD_COPY.wordmark, "bold", 118 * u, "#ffffff");
  const tagline = await textLine(END_CARD_COPY.tagline, "regular", 37 * u, "#ffffff", { alpha: 0.82 });
  const cta = await ctaButton(u);
  const ctaGlow = px(22 * u);
  const link = await textLine(host, "medium", 27 * u, "#ffffff", { alpha: 0.74 });

  const tileBox = tile.height - 2 * glow;
  const ctaBox = cta.height - 2 * ctaGlow;
  const gaps = [44, 14, 26, 50, 26].map((g) => px(g * u));
  const total = tileBox + gaps[0] + kicker.height + gaps[1] + word.height + gaps[2] + tagline.height + gaps[3] + ctaBox + gaps[4] + link.height;
  let y = Math.round((H - total) / 2 - H * 0.015);
  const cx = (s: Sprite) => Math.round((W - s.width) / 2);
  const layers: CardLayer[] = [];
  layers.push({ sprite: tile, x: cx(tile), y: y - glow, start: 0.22, rise: px(34 * u) });
  const logoY = y + tileBox / 2;
  y += tileBox + gaps[0];
  layers.push({ sprite: kicker, x: cx(kicker), y, start: 0.42, rise: px(18 * u) });
  y += kicker.height + gaps[1];
  layers.push({ sprite: word, x: cx(word), y, start: 0.5, rise: px(26 * u) });
  y += word.height + gaps[2];
  layers.push({ sprite: tagline, x: cx(tagline), y, start: 0.66, rise: px(18 * u) });
  y += tagline.height + gaps[3];
  layers.push({ sprite: cta, x: cx(cta), y: y - ctaGlow, start: 0.84, rise: px(18 * u) });
  y += ctaBox + gaps[4];
  layers.push({ sprite: link, x: cx(link), y, start: 0.98, rise: px(12 * u) });
  return { background: await cardBackground(W, H, u, logoY), layers };
}

/* ─────────────── Branding files ─────────────── */

/** Pictures: the badge in the bottom-left corner, same format out as in. */
export async function brandImage(bytes: Buffer, mime: string, host = appHost()): Promise<Buffer> {
  const img = sharp(bytes, { animated: false }).rotate();
  const meta = await img.metadata();
  const w = meta.autoOrient?.width ?? meta.width ?? 0;
  const h = meta.autoOrient?.height ?? meta.height ?? 0;
  if (!w || !h) throw new Error("Couldn't read the picture's size.");
  let unit = brandUnit(w, h);
  let b = await badge(unit, host);
  // A very small picture: shrink the badge until it fits comfortably.
  for (let i = 0; i < 3 && (b.width > w * 0.92 || b.height > h * 0.5); i++) {
    unit *= Math.min((w * 0.9) / b.width, (h * 0.45) / b.height);
    b = await badge(unit, host);
  }
  const { x, y } = badgePosition(w, h, b.width, b.height, "image");
  const out = img.composite([{ input: b.input, left: x, top: y }]);
  if (mime === "image/jpeg") return out.jpeg({ quality: 92, mozjpeg: true }).toBuffer();
  if (mime === "image/webp") return out.webp({ quality: 92 }).toBuffer();
  return out.png().toBuffer();
}

interface Probe {
  width: number;
  height: number;
  /** The frame rate as ffmpeg writes it: the exact fraction when there is one (30000/1001), so no frame drifts. */
  fps: string;
  duration: number;
  audio: boolean;
  alpha: boolean;
  /** The colour matrix to draw the badge and card with: the video's own when it says (SD "bt601"), else HD's bt709. */
  matrix: "bt709" | "bt601";
}

async function probe(file: string): Promise<Probe> {
  const j = JSON.parse(await runCmd("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,width,height,avg_frame_rate,r_frame_rate,duration,pix_fmt,color_space:format=duration", "-of", "json", file], 60_000)) as {
    streams?: { codec_type: string; width?: number; height?: number; avg_frame_rate?: string; r_frame_rate?: string; duration?: string; pix_fmt?: string; color_space?: string }[];
    format?: { duration?: string };
  };
  const v = j.streams?.find((s) => s.codec_type === "video");
  if (!v?.width || !v.height) throw new Error("No picture in that video.");
  const rate = (r?: string) => {
    const [a, b] = (r ?? "").split("/").map(Number);
    const n = a > 0 && b > 0 ? a / b : 0;
    return n >= 12 && n <= 60 ? { n, s: b === 1 ? String(a) : `${a}/${b}` } : null;
  };
  const fps = rate(v.avg_frame_rate) ?? rate(v.r_frame_rate);
  return {
    width: v.width,
    height: v.height,
    fps: fps?.s ?? "30",
    duration: Number(v.duration) || Number(j.format?.duration) || 0,
    audio: !!j.streams?.some((s) => s.codec_type === "audio"),
    alpha: /^(yuva|rgba|argb|bgra|abgr|gbrap|ya)/.test(v.pix_fmt ?? ""),
    matrix: /^(bt470bg|smpte170m|bt601)/i.test(v.color_space ?? "") ? "bt601" : "bt709",
  };
}

/** ffmpeg's flags that tag the copy with the colour matrix its badge and card were drawn in. */
const colorTags = (m: Probe["matrix"]) => {
  const t = m === "bt601" ? "smpte170m" : "bt709";
  return ["-colorspace", t, "-color_primaries", t, "-color_trc", t];
};

/**
 * Writes the watermarked copy of `src` to `dest`: the badge over the whole video, then the end card (cross-faded in
 * from a held last frame, with its sting). Transparent overlays get the badge only and stay transparent.
 * Returns the copy's length in seconds.
 */
export async function brandVideo(src: string, dest: string, host = appHost()): Promise<{ durationSec: number }> {
  const p = await probe(src);
  if (!(p.duration >= 0.5)) throw new Error("Couldn't read how long that video is.");
  const W = p.width - (p.width % 2);
  const H = p.height - (p.height % 2);
  // The badge and card are drawn in RGB; converted with the video's colour matrix so the mint stays Vueio's mint.
  const toYuv = (fmt: string) => `scale=out_color_matrix=${p.matrix}:out_range=tv,format=${fmt}`;
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "vueio-brand-"));
  try {
    const b = await badge(brandUnit(W, H), host);
    const spot = badgePosition(W, H, b.width, b.height, "video");
    const badgeFile = path.join(dir, "badge.png");
    await fs.writeFile(badgeFile, b.input);
    const timeout = Math.max(10 * 60_000, Math.round(p.duration * 3000));
    const preset = process.env.RENDER_PRESET || "veryfast";

    if (p.alpha) {
      // A transparent overlay (ProRes 4444): the badge only, kept in 10-bit 4:4:4 with its transparency.
      const graph = `[1:v]format=rgba,${toYuv("yuva444p10le")}[bd];[0:v]crop=${W}:${H}:0:0,format=yuva444p10le[s];[s][bd]overlay=${spot.x}:${spot.y}:format=yuv444p10:eof_action=repeat,format=yuva444p10le[v]`;
      await runCmd("ffmpeg", ["-hide_banner", "-y", "-i", src, "-i", badgeFile, "-filter_complex", graph, "-map", "[v]", "-map", "0:a?", "-c:v", "prores_ks", "-profile:v", "4444", "-pix_fmt", "yuva444p10le", "-vendor", "apl0", "-c:a", "copy", dest], timeout);
      return { durationSec: Math.round(p.duration) };
    }

    const card = await endCard(W, H, host);
    const fps = p.fps;
    const D = p.duration;
    const C = END_CARD_SECONDS;
    const bgFile = path.join(dir, "card-bg.png");
    await fs.writeFile(bgFile, card.background);
    const inputs: string[] = ["-i", src, "-i", badgeFile, "-loop", "1", "-framerate", String(fps), "-t", C.toFixed(3), "-i", bgFile];
    for (const [i, l] of card.layers.entries()) {
      const f = path.join(dir, `card-${i}.png`);
      await fs.writeFile(f, l.sprite.input);
      inputs.push("-loop", "1", "-framerate", String(fps), "-t", C.toFixed(3), "-i", f);
    }
    const sting = card.layers.length + 3;
    inputs.push("-i", END_STING);
    const silence = sting + 1;
    if (!p.audio) inputs.push("-f", "lavfi", "-t", (D + CROSSFADE).toFixed(3), "-i", "anullsrc=r=48000:cl=stereo");

    const f: string[] = [];
    // The video with the badge, its last frame held a moment longer for the cross-fade.
    f.push(`[1:v]format=rgba,${toYuv("yuva420p")}[bd]`);
    f.push(`[0:v]crop=${W}:${H}:0:0,fps=${fps},setsar=1,format=yuv420p[src]`);
    f.push(`[src][bd]overlay=${spot.x}:${spot.y}:format=yuv420:eof_action=repeat,tpad=stop_mode=clone:stop_duration=${(CROSSFADE + 0.2).toFixed(2)},settb=AVTB[main]`);
    // The end card, composed in RGB (clean text edges), then converted once.
    let last = "[bg]";
    f.push(`[2:v]format=rgba[bg]`);
    for (const [i, l] of card.layers.entries()) {
      const k = i + 3;
      f.push(`[${k}:v]format=rgba,fade=t=in:st=${l.start.toFixed(3)}:d=0.45:alpha=1[l${i}]`);
      f.push(`${last}[l${i}]overlay=x=${l.x}:y='${riseExpr(l.y, l.rise, l.start, 0.6)}':format=rgb[c${i}]`);
      last = `[c${i}]`;
    }
    f.push(`${last}fps=${fps},setsar=1,${toYuv("yuv420p")},settb=AVTB[card]`);
    f.push(`[main][card]xfade=transition=fade:duration=${CROSSFADE}:offset=${D.toFixed(3)},format=yuv420p[v]`);
    // The video's sound eases out over its last 0.2 s (no click), then the sting comes in under the cross-fade.
    const mainAudio = p.audio ? "[0:a]" : `[${silence}:a]`;
    const tail = Math.min(0.2, D / 4);
    // async fills any gap in the video's own sound with silence, so the copy stays in sync and exactly as long.
    f.push(`${mainAudio}aresample=48000:async=1:min_hard_comp=0.01:first_pts=0,aformat=sample_fmts=fltp:channel_layouts=stereo,atrim=0:${D.toFixed(3)},afade=t=out:st=${(D - tail).toFixed(3)}:d=${tail.toFixed(3)},apad=whole_dur=${(D + CROSSFADE).toFixed(3)}[a0]`);
    f.push(`[${sting}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,apad=whole_dur=${C.toFixed(3)},atrim=0:${C.toFixed(3)}[s]`);
    f.push(`[a0][s]acrossfade=d=${CROSSFADE}:c1=tri:c2=tri[a]`);

    await runCmd(
      "ffmpeg",
      ["-hide_banner", "-y", ...inputs, "-filter_complex", f.join(";"), "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", preset, "-crf", "18", "-pix_fmt", "yuv420p", ...colorTags(p.matrix), "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-movflags", "+faststart", dest],
      timeout,
    );
    return { durationSec: Math.round(D + C) };
  } finally {
    await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
