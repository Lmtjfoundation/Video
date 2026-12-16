import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";

process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "vueio-wm-"));
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || "0".repeat(64);
for (const k of ["SUPABASE_URL", "DATABASE_URL", "AZURE_STORAGE_CONNECTION_STRING", "VUEIO_WATERMARK", "APP_URL"]) delete process.env[k];

const HAS_FFMPEG = spawnSync("ffmpeg", ["-version"]).status === 0 && spawnSync("ffprobe", ["-version"]).status === 0;
/** Set BRAND_PREVIEW_DIR to keep the badge, end-card frames and watermarked files for a look by eye. */
const PREVIEW = process.env.BRAND_PREVIEW_DIR;
if (PREVIEW) mkdirSync(PREVIEW, { recursive: true });
const work = mkdtempSync(path.join(tmpdir(), "vueio-wm-work-"));

const ff = (args: string[]) => {
  const r = spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args]);
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${r.stderr.toString().slice(-800)}`);
};
const probe = (file: string) =>
  JSON.parse(spawnSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,width,height,pix_fmt,duration,color_space:format=duration", "-of", "json", file]).stdout.toString()) as {
    streams: { codec_type: string; width?: number; height?: number; pix_fmt?: string; duration?: string; color_space?: string }[];
    format: { duration: string };
  };
/** One frame of a video at `t` seconds, as raw RGB (read as HD video, so tagged and untagged files compare alike). */
async function frameAt(file: string, t: number) {
  const png = path.join(work, `f-${path.basename(file)}-${t}.png`);
  ff(["-ss", String(t), "-i", file, "-frames:v", "1", "-vf", "scale=in_color_matrix=bt709:in_range=tv,format=rgb24", png]);
  const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height, png };
}
/** Mean absolute difference (0–255) between two RGB frames over a rectangle. */
function diff(a: { data: Buffer; w: number }, b: { data: Buffer }, x0: number, y0: number, x1: number, y1: number) {
  let sum = 0;
  let n = 0;
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++)
      for (let c = 0; c < 3; c++) {
        const i = (y * a.w + x) * 3 + c;
        sum += Math.abs(a.data[i] - b.data[i]);
        n++;
      }
  return sum / n;
}
/** Share of pixels in a rectangle that read as Vueio's mint (strong green, less red, some blue). */
function mintShare(f: { data: Buffer; w: number }, x0: number, y0: number, x1: number, y1: number) {
  let hits = 0;
  let n = 0;
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const i = (y * f.w + x) * 3;
      const [r, g, b] = [f.data[i], f.data[i + 1], f.data[i + 2]];
      if (g > 170 && r < 150 && b > 90 && b < 230 && g - r > 70) hits++;
      n++;
    }
  return hits / n;
}

async function makeUser(id: string, plan: "free" | "creator" | "pro" | "unlimited", extra: { role?: "admin" | "user"; staff?: boolean } = {}) {
  const { saveUser } = await import("@/lib/auth");
  await saveUser({
    id,
    kind: "user",
    email: `${id}@example.com`,
    name: id,
    passwordHash: "x",
    role: extra.role ?? "user",
    status: "active",
    plan,
    requireApproval: false,
    ...(extra.staff ? { staff: true } : {}),
    usage: { period: new Date().toISOString().slice(0, 7), credits: 0, posts: 0 },
    createdAt: new Date().toISOString(),
  });
}

async function picture(w: number, h: number, format: "png" | "jpeg") {
  // A soft gradient with detail, like a real picture (a flat colour would hide a misplaced badge).
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8b27a"/><stop offset="1" stop-color="#2d5b8a"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#g)"/><circle cx="${w * 0.6}" cy="${h * 0.4}" r="${Math.min(w, h) * 0.2}" fill="#f4efe6"/></svg>`;
  const img = sharp(Buffer.from(svg));
  return format === "png" ? img.png().toBuffer() : img.jpeg({ quality: 90 }).toBuffer();
}

describe("who gets clean files", () => {
  it("only the top plan (Unlimited), admins and staff; everyone else's carry the watermark", async () => {
    const { watermarkFree } = await import("@/lib/watermark");
    const base = { role: "user" as const, staff: false };
    expect(watermarkFree({ ...base, plan: "free" })).toBe(false);
    expect(watermarkFree({ ...base, plan: "creator" })).toBe(false);
    expect(watermarkFree({ ...base, plan: "pro" })).toBe(false);
    expect(watermarkFree({ ...base, plan: "unlimited" })).toBe(true);
    expect(watermarkFree({ role: "admin", plan: "free", staff: false })).toBe(true);
    expect(watermarkFree({ role: "user", plan: "free", staff: true })).toBe(true);
    // No account (the shared Library, system files): never watermarked.
    expect(watermarkFree(null)).toBe(true);
    process.env.VUEIO_WATERMARK = "off";
    try {
      expect(watermarkFree({ ...base, plan: "free" })).toBe(true);
    } finally {
      delete process.env.VUEIO_WATERMARK;
    }
  });

  it("the plans say so: only Unlimited has noWatermark, and every plan's list tells the customer", async () => {
    const { PLANS } = await import("@/lib/plans");
    for (const p of PLANS) {
      const said = p.highlights.join(" ").toLowerCase();
      if (p.id === "unlimited") {
        expect(p.features.noWatermark).toBe(true);
        expect(said).toContain("no vueio watermark");
      } else {
        expect(p.features.noWatermark).toBe(false);
        expect(said).toContain("vueio watermark");
      }
    }
  });
});

describe("the app's link", () => {
  it("defaults to Vueio's working address and follows APP_URL", async () => {
    const { appUrl, appHost, DEFAULT_APP_URL } = await import("@/lib/app-url");
    expect(DEFAULT_APP_URL).toBe("https://vuio.net");
    expect(appUrl()).toBe(DEFAULT_APP_URL);
    expect(appHost()).toBe("vuio.net");
    process.env.APP_URL = "https://vueio.example/";
    try {
      expect(appUrl()).toBe("https://vueio.example");
      expect(appHost()).toBe("vueio.example");
      process.env.APP_URL = "not a url";
      expect(appUrl()).toBe(DEFAULT_APP_URL);
    } finally {
      delete process.env.APP_URL;
    }
  });

  it("no code points people at the old GhostPost address, which no longer loads", () => {
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const f = path.join(dir, name);
        if (statSync(f).isDirectory()) walk(f);
        else if (/\.(ts|tsx|js|mjs)$/.test(name) && readFileSync(f, "utf8").includes("ghostpost.eastus")) hits.push(f);
      }
    };
    walk(path.join(process.cwd(), "src"));
    expect(hits).toEqual([]);
  });
});

describe("where the badge goes", () => {
  it("keeps clear of each platform's buttons and captions", async () => {
    const { badgeCorner, badgePosition, brandUnit } = await import("@/lib/watermark");
    expect(badgeCorner(1080, 1920, "video")).toBe("top-left"); // TikTok, Reels, Shorts
    expect(badgeCorner(1920, 1080, "video")).toBe("top-right"); // YouTube keeps the bottom right
    expect(badgeCorner(1080, 1080, "video")).toBe("top-right");
    expect(badgeCorner(1080, 1350, "video")).toBe("top-left");
    expect(badgeCorner(1920, 1080, "image")).toBe("bottom-left"); // clear of the thumbnail's length stamp
    expect(brandUnit(1080, 1920)).toBe(1);
    expect(brandUnit(3840, 2160)).toBe(2);
    expect(brandUnit(200, 200)).toBe(0.4);

    const v = badgePosition(1080, 1920, 360, 90, "video");
    expect(v.x).toBeGreaterThanOrEqual(1080 * 0.04);
    expect(v.y).toBeGreaterThanOrEqual(1920 * 0.08); // below the platform's top bar
    expect(v.y + 90).toBeLessThan(1920 * 0.2);
    const l = badgePosition(1920, 1080, 360, 90, "video");
    expect(l.x + 360).toBeLessThanOrEqual(1920 - 1080 * 0.035);
    expect(l.y).toBeLessThan(1080 * 0.1);
    const i = badgePosition(1280, 720, 300, 80, "image");
    expect(i.x).toBeLessThan(1280 * 0.05);
    expect(i.y + 80).toBeLessThanOrEqual(720 - Math.round(720 * 0.035));
    // Never off the picture, however small.
    for (const [w, h] of [[120, 90], [90, 160], [4000, 300]] as const) {
      for (const kind of ["video", "image"] as const) {
        const p = badgePosition(w, h, 100, 40, kind);
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(p.x + 100).toBeLessThanOrEqual(Math.max(100, w));
        expect(p.y + 40).toBeLessThanOrEqual(Math.max(40, h));
      }
    }
  });

  it("eases each end-card line up into place", async () => {
    const { riseExpr } = await import("@/lib/watermark");
    const e = riseExpr(400, 30, 0.5, 0.6);
    expect(e).toBe("400+30*pow(1-clip((t-0.500)/0.600,0,1),3)");
    // The expression ffmpeg evaluates, checked in plain JavaScript.
    const at = (t: number) => 400 + 30 * Math.pow(1 - Math.min(1, Math.max(0, (t - 0.5) / 0.6)), 3);
    expect(at(0)).toBe(430);
    expect(at(1.1)).toBe(400);
    expect(at(0.8)).toBeLessThan(at(0.6));
  });
});

describe("drawing the badge and end card", () => {
  it("draws the badge: logo, 'Made with Vueio' and the link on a see-through pill", async () => {
    const { badge } = await import("@/lib/watermark");
    const b = await badge(1, "vueio-app.eastus.cloudapp.azure.com");
    expect(b.width).toBeGreaterThan(280);
    expect(b.width).toBeLessThan(470);
    expect(b.height).toBeGreaterThan(70);
    expect(b.height).toBeLessThan(120);
    const { data, info } = await sharp(b.input).raw().toBuffer({ resolveWithObject: true });
    expect(info.channels).toBe(4);
    expect(data[3]).toBe(0); // the corner is see-through
    const mid = (Math.round(info.height / 2) * info.width + Math.round(info.width / 2)) * 4;
    expect(data[mid + 3]).toBeGreaterThan(100); // the pill isn't
    const big = await badge(2, "vueio-app.eastus.cloudapp.azure.com"); // same text, twice the size
    expect(big.width).toBeGreaterThan(b.width * 1.8);
    const real = await badge(1); // the live address, vuio.net, is shorter than the longest one tested above
    expect(real.width).toBeLessThan(b.width);
    expect(real.width).toBeGreaterThan(150);
    if (PREVIEW) {
      for (const [w, h, name] of [[1080, 1920, "portrait"], [1920, 1080, "landscape"]] as const) {
        const { badgePosition, brandUnit } = await import("@/lib/watermark");
        const bb = await badge(brandUnit(w, h));
        const pos = badgePosition(w, h, bb.width, bb.height, "video");
        await sharp(await picture(w, h, "png")).composite([{ input: bb.input, left: pos.x, top: pos.y }]).png().toFile(path.join(PREVIEW, `badge-${name}.png`));
      }
    }
  });

  it("lays the end card out centred, in order, inside the frame, for every shape", async () => {
    const { endCard } = await import("@/lib/watermark");
    for (const [W, H] of [[1080, 1920], [1920, 1080], [1080, 1080], [3840, 2160]] as const) {
      const c = await endCard(W, H, "vueio-app.eastus.cloudapp.azure.com");
      const bg = await sharp(c.background).metadata();
      expect([bg.width, bg.height]).toEqual([W, H]);
      expect(c.layers).toHaveLength(6);
      let prev = -1;
      for (const l of c.layers) {
        expect(l.x).toBeGreaterThanOrEqual(0);
        expect(l.y).toBeGreaterThanOrEqual(0);
        expect(l.x + l.sprite.width).toBeLessThanOrEqual(W);
        expect(l.y + l.sprite.height).toBeLessThanOrEqual(H);
        expect(Math.abs(l.x + l.sprite.width / 2 - W / 2)).toBeLessThanOrEqual(1);
        expect(l.y).toBeGreaterThan(prev);
        prev = l.y;
      }
      if (PREVIEW) {
        await sharp(c.background)
          .composite(c.layers.map((l) => ({ input: l.sprite.input, left: l.x, top: l.y })))
          .png()
          .toFile(path.join(PREVIEW, `end-card-${W}x${H}.png`));
      }
    }
  }, 60_000);

  it("watermarks pictures in the bottom-left corner and keeps their size and format", async () => {
    const { brandImage } = await import("@/lib/watermark");
    for (const format of ["png", "jpeg"] as const) {
      const src = await picture(1280, 720, format);
      const out = await brandImage(src, `image/${format}`);
      const m = await sharp(out).metadata();
      expect(m.format).toBe(format);
      expect([m.width, m.height]).toEqual([1280, 720]);
      const a = { ...(await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true })), w: 1280 };
      const b = await sharp(out).removeAlpha().raw().toBuffer();
      const before = { data: a.data, w: 1280 };
      expect(diff(before, { data: b }, 30, 600, 250, 690)).toBeGreaterThan(20); // the badge
      expect(diff(before, { data: b }, 900, 40, 1240, 300)).toBeLessThan(format === "png" ? 0.5 : 3); // the rest is untouched
      if (PREVIEW) writeFileSync(path.join(PREVIEW, `picture.${format === "jpeg" ? "jpg" : "png"}`), out);
    }
    // A cut-out (transparent PNG) stays transparent around the badge.
    const cut = await sharp({ create: { width: 800, height: 800, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).png().toBuffer();
    const { data, info } = await sharp(await brandImage(cut, "image/png")).raw().toBuffer({ resolveWithObject: true });
    expect(info.channels).toBe(4);
    expect(data[(10 * 800 + 790) * 4 + 3]).toBe(0);
    // A tiny picture still gets a badge that fits.
    const tiny = await brandImage(await picture(160, 120, "png"), "image/png");
    expect((await sharp(tiny).metadata()).width).toBe(160);
  });
});

describe.skipIf(!HAS_FFMPEG)("watermarking videos", () => {
  it("vertical video with sound: badge top left, then the 3.2 s end card with its sting", async () => {
    const { brandVideo, END_CARD_SECONDS } = await import("@/lib/watermark");
    const src = path.join(work, "portrait.mp4");
    ff(["-f", "lavfi", "-i", "testsrc2=s=1080x1920:r=30:d=2", "-f", "lavfi", "-i", "sine=f=330:d=2:sample_rate=48000", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", src]);
    const out = path.join(work, "portrait-branded.mp4");
    const { durationSec } = await brandVideo(src, out, "vueio-app.eastus.cloudapp.azure.com");
    expect(durationSec).toBe(5);
    const p = probe(out);
    const v = p.streams.find((s) => s.codec_type === "video")!;
    const a = p.streams.find((s) => s.codec_type === "audio")!;
    expect([v.width, v.height]).toEqual([1080, 1920]);
    expect(v.pix_fmt).toBe("yuv420p");
    expect(v.color_space).toBe("bt709");
    expect(Number(v.duration)).toBeCloseTo(2 + END_CARD_SECONDS, 1);
    expect(Math.abs(Number(a.duration) - Number(v.duration))).toBeLessThan(0.1);

    // Mid-video: the badge is there (top left) and the rest of the picture is the video's own.
    const before = await frameAt(src, 1);
    const after = await frameAt(out, 1);
    expect(diff(before, after, 60, 175, 380, 245)).toBeGreaterThan(15);
    expect(diff(before, after, 600, 900, 1000, 1500)).toBeLessThan(4);
    // The end card: the mint logo in the middle.
    const card = await frameAt(out, 2 + 2.6);
    expect(mintShare(card, 440, 520, 640, 900)).toBeGreaterThan(0.08);
    if (PREVIEW) {
      copyFileSync(out, path.join(PREVIEW, "portrait-branded.mp4"));
      for (const t of [1, 2.2, 2.6, 3.0, 3.6, 4.6]) copyFileSync((await frameAt(out, t)).png, path.join(PREVIEW, `portrait-${t.toFixed(1)}s.png`));
    }
  }, 120_000);

  it("silent widescreen video: badge top right, and the copy gains the sting", async () => {
    const { brandVideo } = await import("@/lib/watermark");
    const src = path.join(work, "wide.mp4");
    ff(["-f", "lavfi", "-i", "testsrc2=s=1280x720:r=24000/1001:d=1.5", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", src]);
    const out = path.join(work, "wide-branded.mp4");
    await brandVideo(src, out);
    const p = probe(out);
    const v = p.streams.find((s) => s.codec_type === "video")!;
    expect([v.width, v.height]).toEqual([1280, 720]);
    const a = p.streams.find((s) => s.codec_type === "audio");
    expect(a).toBeDefined();
    const srcLen = Number(probe(src).streams[0].duration);
    expect(Math.abs(Number(v.duration) - (srcLen + 3.2))).toBeLessThan(0.06);
    expect(Math.abs(Number(a!.duration) - Number(v.duration))).toBeLessThan(0.1);
    const before = await frameAt(src, 0.7);
    const after = await frameAt(out, 0.7);
    expect(diff(before, after, 950, 30, 1250, 80)).toBeGreaterThan(15); // top right
    expect(diff(before, after, 40, 400, 600, 700)).toBeLessThan(4);
    // The sting is audible on the card (not silence).
    const r = spawnSync("ffmpeg", ["-hide_banner", "-ss", "2.2", "-i", out, "-t", "1.5", "-af", "volumedetect", "-f", "null", "-"]);
    const mean = Number(/mean_volume: (-?[\d.]+) dB/.exec(r.stderr.toString())?.[1]);
    expect(mean).toBeGreaterThan(-40);
    if (PREVIEW) copyFileSync(out, path.join(PREVIEW, "wide-branded.mp4"));
  }, 120_000);

  it("a transparent overlay keeps its transparency and length, with the badge only", async () => {
    const { brandVideo } = await import("@/lib/watermark");
    const src = path.join(work, "overlay.mov");
    ff(["-f", "lavfi", "-i", "color=c=black@0.0:s=1280x720:r=30:d=1,format=yuva444p10le", "-c:v", "prores_ks", "-profile:v", "4444", "-pix_fmt", "yuva444p10le", src]);
    const out = path.join(work, "overlay-branded.mov");
    const { durationSec } = await brandVideo(src, out);
    expect(durationSec).toBe(1);
    const v = probe(out).streams.find((s) => s.codec_type === "video")!;
    expect(v.pix_fmt).toMatch(/^yuva444p1[02]le$/); // ProRes 4444 reads back as 10- or 12-bit
    // Alpha: see-through away from the badge, solid on it.
    const png = path.join(work, "overlay.png");
    ff(["-ss", "0.5", "-i", out, "-frames:v", "1", "-pix_fmt", "rgba", png]);
    const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
    const alpha = (x: number, y: number) => data[(y * info.width + x) * 4 + 3];
    expect(alpha(200, 600)).toBe(0);
    let solid = 0;
    for (let x = 960; x < 1240; x += 4) if (alpha(x, 55) > 100) solid++;
    expect(solid).toBeGreaterThan(20);
  }, 120_000);

  it("brands a real video for review (BRAND_PREVIEW_SRC)", async () => {
    const srcFile = process.env.BRAND_PREVIEW_SRC;
    if (!PREVIEW || !srcFile || !existsSync(srcFile)) return;
    const { brandVideo } = await import("@/lib/watermark");
    const out = path.join(PREVIEW, `real-${path.basename(srcFile)}`);
    await brandVideo(srcFile, out);
    const d = Number(probe(out).format.duration);
    for (const t of [1, d - 3.0, d - 2.6, d - 2.1, d - 1.2, d - 0.3]) copyFileSync((await frameAt(out, t)).png, path.join(PREVIEW, `real-${t.toFixed(1)}s.png`));
  }, 600_000);
});

describe("the Media Library hands out the watermarked copy", () => {
  it("serves Vueio's pictures watermarked on Free, clean on Unlimited, and the original to signed 'original' links", async () => {
    const { asUser } = await import("@/lib/db");
    const m = await import("@/lib/media");
    const route = await import("@/app/api/media/file/[owner]/[id]/route");
    const { getUser, saveUser } = await import("@/lib/auth");
    await makeUser("usr_free", "free");
    await makeUser("usr_max", "unlimited");
    await makeUser("usr_admin", "free", { role: "admin" });
    const png = await picture(1080, 1350, "png");
    const get = (owner: string, id: string, url: string) => route.GET(new Request(new URL(url, "http://app.test")), { params: Promise.resolve({ owner, id }) });

    await asUser("usr_free", async () => {
      const made = await m.storeFile("usr_free", { name: "studio.png", type: "image/png", bytes: png }, { made: true });
      expect(made.made).toBe(true);
      expect(made.branded).toMatchObject({ storagePath: `usr_free/${made.id}.vueio.png`, store: "local", type: "image/png" });
      const served = Buffer.from(await (await get("usr_free", made.id, m.signedUrl("usr_free", made.id, 600))).arrayBuffer());
      expect(served.equals(png)).toBe(false);
      expect((await sharp(served).metadata()).width).toBe(1080);
      expect((await m.readPublic(made)).equals(served)).toBe(true);
      // Vueio's own tools still read the original.
      expect((await m.readFile(made)).equals(png)).toBe(true);
      // Links the server signs as "original" serve it; a link edited to ask for it is refused.
      const orig = await get("usr_free", made.id, m.signedUrl("usr_free", made.id, 600, { original: true }));
      expect(orig.status).toBe(200);
      expect(Buffer.from(await orig.arrayBuffer()).equals(png)).toBe(true);
      expect((await get("usr_free", made.id, `${m.signedUrl("usr_free", made.id, 600)}&v=o`)).status).toBe(403);
      const forged = m.signedUrl("usr_free", made.id, 600, { original: true }).replace("v=o", "v=x");
      expect((await get("usr_free", made.id, forged)).status).toBe(403);

      // Uploads and sound are never watermarked.
      const upload = await m.storeFile("usr_free", { name: "mine.png", type: "image/png", bytes: png });
      expect(upload.branded).toBeUndefined();
      expect(Buffer.from(await (await get("usr_free", upload.id, m.signedUrl("usr_free", upload.id, 600))).arrayBuffer()).equals(png)).toBe(true);
      const voice = await m.storeFile("usr_free", { name: "voice.mp3", type: "audio/mpeg", bytes: Buffer.from("ID3 fake") }, { made: true });
      expect(voice.branded).toBeUndefined();

      // Upgrading to Unlimited serves the clean original of what was made before.
      const u = (await getUser("usr_free"))!;
      await saveUser({ ...u, plan: "unlimited" });
      expect(Buffer.from(await (await get("usr_free", made.id, m.signedUrl("usr_free", made.id, 600))).arrayBuffer()).equals(png)).toBe(true);
      expect((await m.publicFile(made)).branded).toBe(false);
      await saveUser({ ...u, plan: "free" });

      // Deleting the file deletes its watermarked copy too.
      const copy = path.join(process.env.DATA_DIR!, "uploads", made.branded!.storagePath);
      expect(existsSync(copy)).toBe(true);
      await m.deleteFile(made);
      expect(existsSync(copy)).toBe(false);
    });

    // Unlimited and admins: no watermarked copy is made at all.
    for (const owner of ["usr_max", "usr_admin"]) {
      await asUser(owner, async () => {
        const item = await m.storeFile(owner, { name: "clean.png", type: "image/png", bytes: png }, { made: true });
        expect(item.branded).toBeUndefined();
        expect(Buffer.from(await (await get(owner, item.id, m.signedUrl(owner, item.id, 600))).arrayBuffer()).equals(png)).toBe(true);
      });
    }
  });

  it.skipIf(!HAS_FFMPEG)("keeps a long render's watermarked copy beside it and reports the copy's length", async () => {
    const { asUser } = await import("@/lib/db");
    const m = await import("@/lib/media");
    await makeUser("usr_pro", "pro");
    const src = path.join(work, "render.mp4");
    ff(["-f", "lavfi", "-i", "testsrc2=s=720x1280:r=30:d=2", "-f", "lavfi", "-i", "sine=f=220:d=2:sample_rate=48000", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", src]);
    await asUser("usr_pro", async () => {
      const item = await m.storeFilePath("usr_pro", { name: "film.mp4", type: "video/mp4", path: src }, { made: true });
      expect(item.branded).toMatchObject({ type: "video/mp4", durationSec: 5 });
      const pub = await m.publicFile(item);
      expect(pub).toMatchObject({ branded: true, durationSec: 5 });
      expect(Number(probe(m.localPath(pub.file)).format.duration)).toBeCloseTo(5.2, 1);
      expect(Number(probe(m.localPath(item)).format.duration)).toBeCloseTo(2, 1);
    });
  }, 120_000);
});
