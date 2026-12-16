/**
 * Draws the ad frame by frame in headless Chromium: loads ad.html, then for every frame calls window.render(t) and
 * saves a PNG screenshot. Several browsers work in parallel on interleaved frames.
 *
 *   node scripts/vueio-promo/render.mjs --media <dir> --timing <timing.json> --qr <qr.svg> --out <frames dir>
 *        [--at 1.5,8.4,29.6] [--workers 4] [--page ad.html --size 1080x1920]
 *
 * <media dir> holds stills/<name>.jpg (the prepared pictures) and jet/0000.jpg... (the JET teaser's frames).
 * --at renders only those moments (named t<seconds>.png), for checking the design.
 */
import fs from "fs";
import os from "os";
import path from "path";
import { createRequire } from "module";
import { fileURLToPath } from "url";

// Playwright with its Chromium (not a dependency of the app: installed globally here, or `npm i -D playwright`).
const { chromium } = createRequire(import.meta.url)("playwright");

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..", "..");
const args = Object.fromEntries(
  process.argv.slice(2).reduce((a, v, i, all) => (v.startsWith("--") ? [...a, [v.slice(2), all[i + 1]]] : a), []),
);
const MEDIA = path.resolve(args.media);
const OUT = path.resolve(args.out);
const timeline = JSON.parse(fs.readFileSync(path.join(HERE, "timeline.json"), "utf8"));
const timing = JSON.parse(fs.readFileSync(args.timing, "utf8"));
const qr = fs.readFileSync(args.qr, "utf8");
const [width, height] = (args.size || `${timeline.width}x${timeline.height}`).split("x").map(Number);
const pageFile = args.page || "ad.html";
fs.mkdirSync(OUT, { recursive: true });

const fps = timeline.fps;
const total = Math.round(timeline.duration * fps);
const jobs = args.at
  ? args.at.split(",").map((s) => ({ t: Number(s), file: path.join(OUT, `t${Number(s).toFixed(2)}.png`) }))
  : Array.from({ length: total }, (_, f) => ({ t: f / fps, file: path.join(OUT, `f${String(f).padStart(5, "0")}.png`) }));
const workers = Math.max(1, Math.min(Number(args.workers || Math.min(4, os.cpus().length)), jobs.length));

async function worker(k) {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => console.error(`[page ${k}]`, e.message));
  page.on("console", (m) => m.type() === "error" && console.error(`[page ${k}]`, m.text()));
  await page.route("http://ad.local/**", (route) => {
    const p = decodeURIComponent(new URL(route.request().url()).pathname);
    const file = p.startsWith("/repo/") ? path.join(ROOT, p.slice(6)) : p.startsWith("/media/") ? path.join(MEDIA, p.slice(7)) : p.startsWith("/src/") ? path.join(HERE, p.slice(5)) : null;
    if (!file || !fs.existsSync(file)) return route.fulfill({ status: 404, body: `missing ${p}` });
    return route.fulfill({ path: file });
  });
  await page.goto(`http://ad.local/src/${pageFile}`);
  const info = await page.evaluate((data) => window.init(data), { timeline, timing, qr });
  if (k === 0) console.log("fonts loaded:", info.fonts);
  let done = 0;
  for (let i = k; i < jobs.length; i += workers) {
    const { t, file } = jobs[i];
    await page.evaluate((x) => window.render(x), t);
    await page.screenshot({ path: file, type: "png" });
    done++;
    if (k === 0 && done % 30 === 0) console.log(`frame ${i}/${jobs.length}`);
  }
  await browser.close();
}

const t0 = Date.now();
await Promise.all(Array.from({ length: workers }, (_, k) => worker(k)));
console.log(`${jobs.length} frames in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
