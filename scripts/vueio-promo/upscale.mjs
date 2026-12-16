/**
 * Prepares the ad's pictures: each showcase picture (720x1268, as the engine made it) is enlarged 2x with Swin2SR,
 * an open super-resolution model, on the CPU (about three minutes a picture), so the 1080x1920 ad stays sharp.
 * Pictures already done are skipped.
 *
 *   node scripts/vueio-promo/upscale.mjs <out dir> [model cache dir] [names...]
 */
import { execFileSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const [out, cache, ...names] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const ALL = ["h1", "h2", "h3", "c0", "c1", "c2", "c3"];
// One picture per process: the model's working memory (several GB) is only fully returned when the process exits.
if (names.length !== 1) {
  for (const n of names.length ? names : ALL) {
    if (!fs.existsSync(path.join(out, `${n}.png`))) execFileSync(process.execPath, [fileURLToPath(import.meta.url), out, cache || path.join(out, "models"), n], { stdio: "inherit" });
  }
  process.exit(0);
}
const { env, pipeline, RawImage } = await import("@huggingface/transformers");
env.cacheDir = cache || path.join(out, "models");
const up = await pipeline("image-to-image", "Xenova/swin2SR-classical-sr-x2-64", { dtype: "fp32", device: "cpu" });
for (const n of names) {
  const dest = path.join(out, `${n}.png`);
  if (fs.existsSync(dest)) continue;
  const t0 = Date.now();
  const img = await up(await RawImage.read(path.join("public/promo/showcase", `${n}.jpg`)));
  await img.save(dest);
  console.log(n, img.width, img.height, `${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
