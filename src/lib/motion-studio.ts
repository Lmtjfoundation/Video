import "server-only";
import { promises as fs } from "fs";
import os from "os";
import path from "path";
import { db } from "./db";
import { MediaGenError } from "./gemini-media";
import { replicateKey } from "./integrations";
import { readFile, storeFile } from "./media";
import { ownEngineReady, ownVideoEdit } from "./own-video";
import { minimaxMotion, minimaxReady } from "./azure-minimax";
import { replicateReady, seedanceFilm, uploadToReplicate, type RefFile } from "./replicate-video";
import { runCmd } from "./proc";
import type { MediaItem } from "./types";
import { sleep } from "./utils";
import {
  animateInput,
  clipBounds,
  creditsFor,
  directorBrief,
  ENGINE_LABEL,
  engineDirectorBrief,
  motionSlug,
  planMotion,
  proInput,
  swapPrompt,
  transferPrompt,
  type MotionAvailability,
  type MotionEngineId,
  type MotionFrame,
  type MotionRequest,
  type MotionShot,
  type TrimmedClip,
} from "./motion-plan";

/**
 * Motion Studio on the server: trims each reference clip, films every shot on the chosen engine, frames and levels
 * the results, cuts them together in slot order and saves everything to the Media Library. The plan, prices and
 * prompts live in motion-plan.ts. Engines:
 * - Vueio Engine: the owner's GPU (Wan 2.1 VACE through ownVideoEdit), up to 5 seconds a shot, for all three
 *   workflows: motion transfer, character swap (the engine's swap task) and Director shots (the first motion clip
 *   with up to three reference pictures).
 * - Motion Pro: Kling 3.0 Motion Control on Replicate. Animate and Swap: Wan 2.2 Animate on Replicate.
 * - Director: Seedance 2.5 on Replicate with its full reference set (seedanceFilm).
 * - Motion Fast: MiniMax H3 on the owner's Azure Foundry (azure-minimax.ts), motion transfer only. It needs no GPU of
 *   Vueio's own and works in Azure-only mode, so motion transfer works with only Azure connected.
 * Replicate is never called in Azure-only mode (replicateKey() is empty there), so every workflow runs on Vueio Engine then.
 * Messages that reach members name Vueio, never a model or a vendor.
 */

export const MOTION_MODELS = {
  pro: "kwaivgi/kling-v3-motion-control",
  animate: "wan-video/wan-2.2-animate-animation",
  swap: "wan-video/wan-2.2-animate-replace",
} as const;

const NOT_ON = "Vueio's cloud motion engines aren't switched on yet. The admin turns them on in Admin → App settings → Integrations.";
const BLOCKED = "The content filter declined this shot. Try a different picture or clip, or reword the direction.";

export async function motionAvailability(): Promise<MotionAvailability> {
  const [engine, swap, cloud, fast] = await Promise.all([
    ownEngineReady("video-edits").catch(() => false),
    ownEngineReady("video-swap").catch(() => false),
    replicateReady().catch(() => false),
    minimaxReady().catch(() => false),
  ]);
  return { engine, engineSwap: engine && swap, cloud, fast };
}

// ---------- Files ----------

async function tmp<T>(fn: (dir: string) => Promise<T>): Promise<T> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "vueio-motion-"));
  try {
    return await fn(dir);
  } finally {
    await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
const ff = (args: string[], ms = 20 * 60_000) => runCmd("ffmpeg", ["-hide_banner", "-y", ...args], ms);

type Info = { duration: number; width: number; height: number; audio: boolean };
async function probe(file: string): Promise<Info> {
  const j = JSON.parse(await runCmd("ffprobe", ["-v", "error", "-show_entries", "format=duration:stream=codec_type,width,height", "-of", "json", file], 60_000)) as {
    format?: { duration?: string };
    streams?: { codec_type?: string; width?: number; height?: number }[];
  };
  const v = (j.streams ?? []).find((s) => s.codec_type === "video");
  return { duration: Number(j.format?.duration) || 0, width: Number(v?.width) || 0, height: Number(v?.height) || 0, audio: (j.streams ?? []).some((s) => s.codec_type === "audio") };
}

/** The nearest of Vueio's three frames to a picture or clip of w×h. */
export const aspectOf = (w: number, h: number): Exclude<MotionFrame, "auto"> => (!w || !h ? "9:16" : w / h > 1.25 ? "16:9" : w / h < 0.8 ? "9:16" : "1:1");
export const frameSize = (aspect: Exclude<MotionFrame, "auto">): [number, number] => (aspect === "16:9" ? [1920, 1080] : aspect === "1:1" ? [1080, 1080] : [1080, 1920]);

/**
 * A filter chain that fits [in] into W×H as [out] at 30 fps. A shot already close to the frame's shape fills it; any
 * other shape sits whole over a blurred, darkened copy of itself (no black bars, nothing cut off).
 */
export function fitChain(input: string, out: string, w: number, h: number, W: number, H: number): string {
  const tail = `setsar=1,fps=30,format=yuv420p[${out}]`;
  if (w && h && Math.abs(w / h - W / H) / (W / H) < 0.03) return `[${input}]scale=${W}:${H}:force_original_aspect_ratio=increase:flags=lanczos,crop=${W}:${H},${tail}`;
  return (
    `[${input}]split=2[${out}_a][${out}_b];` +
    `[${out}_a]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},gblur=sigma=40,eq=brightness=-0.07[${out}_bg];` +
    `[${out}_b]scale=${W}:${H}:force_original_aspect_ratio=decrease:flags=lanczos[${out}_fg];` +
    `[${out}_bg][${out}_fg]overlay=(W-w)/2:(H-h)/2,${tail}`
  );
}
const ENCODE = ["-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", "-movflags", "+faststart"];

async function mediaOf(id: string, kinds: MediaItem["kind"][], what: string): Promise<MediaItem> {
  const m = await db().get<MediaItem>("media", id);
  if (!m || !kinds.includes(m.kind)) throw new MediaGenError(`Choose ${what} from your Media Library.`);
  return m;
}
const ext = (m: MediaItem) => m.storagePath.split(".").pop() || "bin";

/** Every slot's file is in the person's Media Library and is the right kind. */
export async function checkMotionMedia(req: MotionRequest): Promise<void> {
  await Promise.all([
    ...req.characters.map((c) => mediaOf(c.mediaId, ["image"], "a picture for each character")),
    ...req.clips.map((c) => mediaOf(c.mediaId, ["video"], "a video for each motion clip")),
    ...req.places.map((p) => mediaOf(p, ["image"], "a picture for each setting")),
    ...req.styles.map((p) => mediaOf(p, ["image"], "a picture for each look")),
    ...(req.cameraClip ? [mediaOf(req.cameraClip.mediaId, ["video"], "a video for the camera clip")] : []),
    ...(req.soundtrack ? [mediaOf(req.soundtrack, ["audio"], "an audio file for the soundtrack")] : []),
  ]);
}

/** Whether any reference is a Mature (18+) file: then the results are too (never posted automatically). */
async function anyMature(req: MotionRequest): Promise<boolean> {
  const ids = [...req.characters.map((c) => c.mediaId), ...req.clips.map((c) => c.mediaId), ...req.places, ...req.styles, ...(req.cameraClip ? [req.cameraClip.mediaId] : [])];
  const items = await Promise.all(ids.map((id) => db().get<MediaItem>("media", id)));
  return items.some((m) => !!m?.mature);
}

/**
 * The part of a clip to use, as an upright H.264 MP4 (longest side at most 1920) with its sound. The trim is held
 * inside the real clip; it fails when what's left is shorter than `min`.
 */
async function trimClip(dir: string, c: TrimmedClip, tag: string, bounds: { min: number; max: number }): Promise<{ file: string; seconds: number; info: Info }> {
  const m = await mediaOf(c.mediaId, ["video"], "a video for each motion clip");
  const src = path.join(dir, `${tag}-src.${ext(m)}`);
  await fs.writeFile(src, await readFile(m));
  const total = (await probe(src)).duration;
  const start = Math.max(0, Math.min(c.start, total - bounds.min));
  const length = Math.min(bounds.max, c.length, total - start);
  if (!(length >= bounds.min - 0.05)) throw new MediaGenError(`The clip "${m.name}" is shorter than ${bounds.min} seconds after trimming.`);
  const file = path.join(dir, `${tag}.mp4`);
  const even = (side: string) => `trunc(min(1920,${side})/2)*2`;
  await ff([
    "-ss", start.toFixed(3), "-i", src, "-t", length.toFixed(3),
    "-map", "0:v:0", "-map", "0:a:0?",
    "-vf", `scale='if(gte(iw,ih),${even("iw")},-2)':'if(gte(iw,ih),-2,${even("ih")})':flags=lanczos,setsar=1`,
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "17", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", "-movflags", "+faststart", file,
  ]);
  await fs.rm(src, { force: true });
  const info = await probe(file);
  return { file, seconds: Math.min(length, info.duration || length), info };
}

/** A smaller copy of a trimmed clip to send as a reference (longest side 1280, no sound): quick to upload whole. */
async function referenceCopy(dir: string, file: string, tag: string): Promise<Buffer> {
  const out = path.join(dir, `${tag}-ref.mp4`);
  const even = (side: string) => `trunc(min(1280,${side})/2)*2`;
  await ff(["-i", file, "-an", "-vf", `scale='if(gte(iw,ih),${even("iw")},-2)':'if(gte(iw,ih),-2,${even("ih")})':flags=lanczos,setsar=1`, "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out]);
  return fs.readFile(out);
}

/**
 * A character picture the cloud engines accept: an upright JPEG, 512–3840 px, no wider or taller than 2.5:1. With
 * a frame chosen, it's cropped to that frame around what draws the eye, so the shot comes out in that shape.
 */
async function prepPicture(bytes: Buffer, frame: MotionFrame, maxSide = 3840): Promise<Buffer> {
  const sharp = (await import("sharp")).default;
  const meta = await sharp(bytes, { failOn: "none" }).metadata();
  let w = meta.width ?? 0;
  let h = meta.height ?? 0;
  if ((meta.orientation ?? 1) >= 5) [w, h] = [h, w];
  if (!w || !h) throw new MediaGenError("One of the pictures couldn't be read. Upload it again as a JPG or PNG.");
  let tw: number;
  let th: number;
  if (frame !== "auto") [tw, th] = frameSize(frame);
  else {
    const r = Math.min(2.5, Math.max(0.4, w / h));
    [tw, th] = r >= w / h ? [w, Math.round(w / r)] : [Math.round(h * r), h];
    const s = Math.min(maxSide / Math.max(tw, th), Math.max(1, 512 / Math.min(tw, th)));
    [tw, th] = [Math.round(tw * s), Math.round(th * s)];
  }
  return sharp(bytes, { failOn: "none" }).rotate().resize(tw, th, { fit: "cover", position: sharp.strategy.attention }).flatten({ background: "#ffffff" }).jpeg({ quality: 92, mozjpeg: true }).toBuffer();
}

/** One shot, framed and with an audio track (silent when there's no sound to keep), ready to save or cut. */
async function finishShot(raw: string, out: string, o: { frame: MotionFrame; audio: "own" | string | null }): Promise<Info> {
  const r = await probe(raw);
  const aspect = o.frame === "auto" ? aspectOf(r.width, r.height) : o.frame;
  const [W, H] = frameSize(aspect);
  const args = ["-i", raw];
  let audio: string[];
  if (o.audio === "own" && r.audio) audio = ["-map", "0:a:0"];
  else if (o.audio && o.audio !== "own" && (await probe(o.audio)).audio) {
    args.push("-i", o.audio);
    audio = ["-map", "1:a:0"];
  } else {
    args.push("-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo");
    audio = ["-map", "1:a:0"];
  }
  const length = r.duration > 0 ? ["-t", r.duration.toFixed(3)] : ["-shortest"];
  await ff([...args, "-filter_complex", fitChain("0:v", "v", r.width, r.height, W, H), "-map", "[v]", ...audio, ...length, ...ENCODE, out]);
  return probe(out);
}

/**
 * The shots cut together in order, in one frame (the first shot's, unless one was chosen). A soundtrack replaces the
 * shots' own sound and fades out at the end; either way the sound is levelled to -14 LUFS like Vueio's other videos.
 */
async function cutTogether(parts: string[], out: string, o: { frame: MotionFrame; soundtrack?: string; keepSound: boolean }): Promise<void> {
  const infos = await Promise.all(parts.map(probe));
  const [W, H] = frameSize(o.frame === "auto" ? aspectOf(infos[0].width, infos[0].height) : o.frame);
  const total = infos.reduce((s, x) => s + x.duration, 0);
  const graph = parts.map((_, k) => `${fitChain(`${k}:v`, `v${k}`, infos[k].width, infos[k].height, W, H)};[${k}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,asetpts=PTS-STARTPTS[a${k}]`);
  graph.push(`${parts.map((_, k) => `[v${k}][a${k}]`).join("")}concat=n=${parts.length}:v=1:a=1[v][a]`);
  const args = parts.flatMap((p) => ["-i", p]);
  const fade = (d: number) => `afade=t=out:st=${Math.max(0, total - d).toFixed(3)}:d=${d}`;
  if (o.soundtrack) {
    args.push("-i", o.soundtrack);
    graph.push(`[a]anullsink`, `[${parts.length}:a]aresample=48000,apad,atrim=0:${total.toFixed(3)},asetpts=PTS-STARTPTS,${fade(1.5)},loudnorm=I=-14:TP=-1.5:LRA=11[m]`);
  } else if (o.keepSound) graph.push(`[a]loudnorm=I=-14:TP=-1.5:LRA=11,${fade(0.4)}[m]`);
  else graph.push(`[a]anull[m]`);
  await ff([...args, "-filter_complex", graph.join(";"), "-map", "[v]", "-map", "[m]", "-t", total.toFixed(3), ...ENCODE, out]);
}

// ---------- Cloud engines ----------

const REPLICATE = "https://api.replicate.com/v1";
type Prediction = { id?: string; status?: string; output?: unknown; error?: unknown };

async function cloud(pathname: string, key: string, init: RequestInit = {}): Promise<Prediction> {
  for (let tries = 0; ; tries++) {
    const res = await fetch(`${REPLICATE}${pathname}`, { ...init, headers: { Authorization: `Bearer ${key}`, ...(init.headers ?? {}) }, signal: AbortSignal.timeout(150_000) });
    const text = await res.text();
    if (res.ok) return JSON.parse(text || "{}") as Prediction;
    // Too many requests: nothing was started, so asking again is safe.
    if (res.status === 429 && tries < 3) {
      await sleep(10_000 * (tries + 1));
      continue;
    }
    console.warn(`[motion] cloud engine answered ${res.status}: ${text.replace(/\s+/g, " ").slice(0, 300)}`);
    if ([401, 402, 403].includes(res.status) || /billing|insufficient|payment/i.test(text)) throw new MediaGenError(NOT_ON, "config");
    if (/sensitive|safety|flagged|policy|nsfw/i.test(text)) throw new MediaGenError(BLOCKED, "blocked");
    throw new MediaGenError(`Vueio couldn't start filming (error ${res.status}). Please try again.`);
  }
}

/** One prediction on Replicate: waits for it (cancelling it if it runs past `timeoutMs`) and returns the video. */
export async function replicatePredict(model: string, input: Record<string, unknown>, timeoutMs: number): Promise<Buffer> {
  const key = await replicateKey();
  if (!key) throw new MediaGenError(NOT_ON, "config");
  let p = await cloud(`/models/${model}/predictions`, key, { method: "POST", headers: { "Content-Type": "application/json", Prefer: "wait=60" }, body: JSON.stringify({ input }) });
  const deadline = Date.now() + timeoutMs;
  while (p.status !== "succeeded") {
    if (p.status === "failed" || p.status === "canceled") {
      const why = String(p.error ?? "no reason given");
      console.warn(`[motion] ${model} failed: ${why.slice(0, 300)}`);
      if (/sensitive|safety|flagged|policy|nsfw|moderat/i.test(why)) throw new MediaGenError(BLOCKED, "blocked");
      throw new MediaGenError("Vueio couldn't film this shot. Motion works best with one person fully in frame in both the picture and the clip. Please try again.");
    }
    if (!p.id) throw new MediaGenError("Vueio couldn't start filming. Please try again.");
    if (Date.now() > deadline) {
      await cloud(`/predictions/${p.id}/cancel`, key, { method: "POST" }).catch(() => {});
      throw new MediaGenError("Filming took too long. Please try again.");
    }
    await sleep(5000);
    p = await cloud(`/predictions/${p.id}`, key);
  }
  const out = p.output;
  const url = Array.isArray(out) ? String(out[0] ?? "") : out && typeof out === "object" ? String((out as { video?: unknown }).video ?? "") : String(out ?? "");
  if (!/^https:\/\//.test(url)) throw new MediaGenError("Filming finished without a video. Please try again.");
  const res = await fetch(url, { signal: AbortSignal.timeout(300_000) });
  if (!res.ok) throw new MediaGenError(`Saving the finished video failed (${res.status}). Please try again.`);
  return Buffer.from(await res.arrayBuffer());
}

async function cloudUpload(bytes: Buffer, mime: string, name: string): Promise<string> {
  const key = await replicateKey();
  if (!key) throw new MediaGenError(NOT_ON, "config");
  try {
    return await uploadToReplicate(key, bytes, mime, name);
  } catch (e) {
    console.warn(`[motion] upload failed: ${(e as Error).message.slice(0, 300)}`);
    throw new MediaGenError(e instanceof MediaGenError && e.kind === "config" ? NOT_ON : "Vueio couldn't send a reference to its camera. Please try again.", e instanceof MediaGenError ? e.kind : undefined);
  }
}

// ---------- The run ----------

export type MotionDeps = {
  /** Vueio's own engine: a motion transfer, character swap or Director shot of up to 5 seconds. */
  edit: typeof ownVideoEdit;
  /** A cloud engine: the model, its input, how long to wait. Returns the MP4. */
  predict: (model: string, input: Record<string, unknown>, timeoutMs: number) => Promise<Buffer>;
  /** Makes a file reachable by the cloud engines; returns its link. */
  upload: (bytes: Buffer, mime: string, name: string) => Promise<string>;
  director: typeof seedanceFilm;
  /** Motion Fast on Azure: a character picture moving like a clip. Returns the MP4. */
  fast: typeof minimaxMotion;
  store: typeof storeFile;
};
const DEFAULT_DEPS: MotionDeps = { edit: ownVideoEdit, predict: replicatePredict, upload: cloudUpload, director: seedanceFilm, fast: minimaxMotion, store: storeFile };

const userMessage = (e: unknown) => (e instanceof MediaGenError ? e.message : "something went wrong. Please try again.");

async function eachLimit<T>(items: T[], limit: number, fn: (x: T, i: number) => Promise<void>) {
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, async () => {
      while (next < items.length) {
        const i = next++;
        await fn(items[i], i);
      }
    }),
  );
}

type Ctx = { dir: string; req: MotionRequest; engine: MotionEngineId; pictures: { bytes: Buffer; mime: string }[]; deps: MotionDeps };

async function transferShot(ctx: Ctx, k: number, shot: MotionShot): Promise<{ file: string; seconds: number }> {
  const { dir, req, engine, deps } = ctx;
  const t = await trimClip(dir, shot.clip, `clip${k}`, clipBounds(engine, req.orientation));
  const pic = ctx.pictures[shot.clip.character];
  if (!pic) throw new MediaGenError("Choose who performs this clip.");
  const raw = path.join(dir, `raw${k}.mp4`);
  let audio: "own" | string | null;
  if (engine === "engine") {
    const aspect = req.frame === "auto" ? aspectOf(t.info.width, t.info.height) : req.frame;
    const swap = req.workflow === "swap";
    const prompt = swap ? swapPrompt(req, shot.clip) : transferPrompt(req, shot.clip, engine);
    await fs.writeFile(raw, await deps.edit({ task: swap ? "swap" : "motion", video: await fs.readFile(t.file), prompt, image: { bytes: pic.bytes, mime: pic.mime }, aspect, seconds: t.seconds }));
    audio = req.keepSound && t.info.audio ? t.file : null;
  } else if (engine === "fast") {
    const aspect = req.frame === "auto" ? aspectOf(t.info.width, t.info.height) : req.frame;
    const [image, video] = await Promise.all([prepPicture(pic.bytes, req.frame, 2048), referenceCopy(dir, t.file, `clip${k}`)]);
    const prompt = transferPrompt(req, shot.clip, engine);
    await fs.writeFile(raw, await deps.fast({ prompt, image, video, seconds: t.seconds, resolution: req.quality === "high" ? "1080P" : "768P", aspect }));
    // The shot keeps the clip's own sound (Motion Fast makes its own, which isn't the clip's).
    audio = req.keepSound && t.info.audio ? t.file : null;
  } else {
    if (engine !== "pro" && engine !== "animate" && engine !== "swap") throw new MediaGenError("Choose an engine for the motion transfer.");
    // Swap keeps the clip's own frame; the others take their frame from the picture.
    const image = await prepPicture(pic.bytes, engine === "swap" ? "auto" : req.frame);
    const [imageUrl, videoUrl] = await Promise.all([deps.upload(image, "image/jpeg", `character-${k + 1}.jpg`), deps.upload(await fs.readFile(t.file), "video/mp4", `motion-${k + 1}.mp4`)]);
    const input =
      engine === "pro"
        ? proInput({ image: imageUrl, video: videoUrl, prompt: transferPrompt(req, shot.clip, engine), quality: req.quality, keepSound: req.keepSound, orientation: req.orientation })
        : animateInput({ image: imageUrl, video: videoUrl, quality: req.quality, keepSound: req.keepSound, swap: engine === "swap" });
    await fs.writeFile(raw, await deps.predict(MOTION_MODELS[engine], input, (engine === "pro" ? 30 : 40) * 60_000));
    audio = req.keepSound ? "own" : null;
  }
  const out = path.join(dir, `shot${k}.mp4`);
  const done = await finishShot(raw, out, { frame: req.frame, audio });
  return { file: out, seconds: Math.min(t.seconds, done.duration || t.seconds) };
}

async function soundtrackFile(dir: string, id: string): Promise<string> {
  const m = await mediaOf(id, ["audio"], "an audio file for the soundtrack");
  const file = path.join(dir, `soundtrack.${ext(m)}`);
  await fs.writeFile(file, await readFile(m));
  return file;
}

async function directorShot(ctx: Ctx, say: (m: string) => void, soundtrack?: string): Promise<string> {
  const { dir, req, deps } = ctx;
  const brief = directorBrief(req);
  say("Preparing the references…");
  const images: RefFile[] = await Promise.all(
    brief.images.map(async (id, i) => ({ bytes: await prepPicture(await readFile(await mediaOf(id, ["image"], "each reference picture")), "auto", 2048), mime: "image/jpeg", name: `image-${i + 1}.jpg` })),
  );
  const videos: RefFile[] = [];
  for (const [i, c] of brief.videos.entries()) {
    const t = await trimClip(dir, c, `ref${i}`, clipBounds("director", req.orientation));
    videos.push({ bytes: await fs.readFile(t.file), mime: "video/mp4", name: `video-${i + 1}.mp4` });
  }
  const audios: RefFile[] = [];
  if (brief.audio && soundtrack) {
    const mp3 = path.join(dir, "reference-audio.mp3");
    await ff(["-i", soundtrack, "-t", "30", "-vn", "-ac", "2", "-ar", "44100", "-c:a", "libmp3lame", "-b:a", "192k", mp3]);
    audios.push({ bytes: await fs.readFile(mp3), mime: "audio/mpeg", name: "soundtrack.mp3" });
  }
  say(`Filming the shot with ${ENGINE_LABEL.director} (this takes a few minutes)…`);
  let bytes: Buffer;
  try {
    bytes = await deps.director({ prompt: brief.prompt, images, videos, audios, seconds: req.seconds, aspect: req.frame === "auto" ? "adaptive" : req.frame, audio: req.nativeSound, timeoutMs: 20 * 60_000 });
  } catch (e) {
    console.warn(`[motion] director failed: ${(e as Error).message.slice(0, 300)}`);
    const kind = e instanceof MediaGenError ? e.kind : undefined;
    throw new MediaGenError(kind === "blocked" ? BLOCKED : kind === "config" ? NOT_ON : `${ENGINE_LABEL.director} couldn't film this shot. Please try again.`, kind);
  }
  const raw = path.join(dir, "director-raw.mp4");
  await fs.writeFile(raw, bytes);
  const shot = path.join(dir, "director.mp4");
  await finishShot(raw, shot, { frame: req.frame, audio: req.nativeSound ? "own" : null });
  if (!soundtrack || req.nativeSound) return shot;
  say("Laying the soundtrack under the shot…");
  const scored = path.join(dir, "director-scored.mp4");
  await cutTogether([shot], scored, { frame: req.frame, soundtrack, keepSound: false });
  return scored;
}

/**
 * A Director shot on Vueio Engine: the first motion clip's movement, performed with up to three reference pictures
 * (the performer first). The shot keeps the clip's sound, or the soundtrack plays under it.
 */
async function engineDirectorShot(ctx: Ctx, say: (m: string) => void, soundtrack?: string): Promise<{ file: string; seconds: number }> {
  const { dir, req, deps } = ctx;
  const brief = engineDirectorBrief(req);
  say("Preparing the references…");
  const [lead, ...more] = await Promise.all(
    brief.pictures.map(async (id) => ({ bytes: await prepPicture(await readFile(await mediaOf(id, ["image"], "each reference picture")), "auto", 2048), mime: "image/jpeg" })),
  );
  if (!lead) throw new MediaGenError("Add a picture of who performs the motion.");
  const t = await trimClip(dir, req.clips[0], "clip0", clipBounds("engine", req.orientation));
  const aspect = req.frame === "auto" ? aspectOf(t.info.width, t.info.height) : req.frame;
  say(`Filming the shot with ${ENGINE_LABEL.engine}…`);
  const raw = path.join(dir, "director-raw.mp4");
  try {
    await fs.writeFile(raw, await deps.edit({ task: "motion", video: await fs.readFile(t.file), prompt: brief.prompt, image: lead, images: more, aspect, seconds: t.seconds }));
  } catch (e) {
    console.warn(`[motion] engine director failed: ${(e as Error).message.slice(0, 300)}`);
    throw new MediaGenError(e instanceof MediaGenError ? e.message : `${ENGINE_LABEL.engine} couldn't film this shot. Please try again.`, e instanceof MediaGenError ? e.kind : undefined);
  }
  const shot = path.join(dir, "director.mp4");
  const done = await finishShot(raw, shot, { frame: req.frame, audio: !soundtrack && req.keepSound && t.info.audio ? t.file : null });
  const seconds = Math.min(t.seconds, done.duration || t.seconds);
  if (!soundtrack) return { file: shot, seconds };
  say("Laying the soundtrack under the shot…");
  const scored = path.join(dir, "director-scored.mp4");
  await cutTogether([shot], scored, { frame: req.frame, soundtrack, keepSound: false });
  return { file: scored, seconds };
}

/**
 * Films a Motion Studio request and saves the results to the person's Media Library. The credits were taken when it
 * started: a clip that can't be filmed (or comes out shorter than asked) gives its credits back through `refund`;
 * when nothing could be filmed it throws, and the caller returns what's left.
 */
export async function runMotion(
  userId: string,
  req: MotionRequest,
  o: { say: (m: string) => void; refund: (credits: number) => Promise<void>; avail?: MotionAvailability; deps?: Partial<MotionDeps> },
): Promise<{ saved: MediaItem[]; failed: string[]; message: string }> {
  const deps: MotionDeps = { ...DEFAULT_DEPS, ...o.deps };
  const plan = planMotion(req, o.avail ?? (await motionAvailability()));
  if (plan.problems.length) throw new MediaGenError(plan.problems[0]);
  const mature = await anyMature(req);
  const save = async (name: string, file: string) => deps.store(userId, { name, type: "video/mp4", bytes: await fs.readFile(file) }, { uncapped: true, mature, made: true });
  const title = motionSlug(req.direction || req.characters.map((c) => c.name).filter(Boolean).join(" ") || req.workflow);
  return tmp(async (dir) => {
    const ctx: Ctx = { dir, req, engine: plan.engine, pictures: [], deps };
    const soundtrack = req.soundtrack ? await soundtrackFile(dir, req.soundtrack) : undefined;
    if (req.workflow === "director" && plan.engine === "engine") {
      const r = await engineDirectorShot(ctx, o.say, soundtrack);
      const used = creditsFor(plan.engine, req.quality, r.seconds);
      if (used < plan.credits) await o.refund(plan.credits - used);
      const item = await save(`motion-director-${title}.mp4`, r.file);
      return { saved: [item], failed: [], message: `Saved to your Media Library: ${item.name}` };
    }
    if (plan.engine === "director") {
      const file = await directorShot(ctx, o.say, soundtrack);
      const item = await save(`motion-director-${title}.mp4`, file);
      return { saved: [item], failed: [], message: `Saved to your Media Library: ${item.name}` };
    }
    ctx.pictures = await Promise.all(req.characters.map(async (c) => {
      const m = await mediaOf(c.mediaId, ["image"], "a picture for each character");
      return { bytes: await readFile(m), mime: m.type };
    }));
    const n = plan.shots.length;
    const done: ({ file: string; item: MediaItem } | null)[] = Array(n).fill(null);
    const failures: { k: number; why: string }[] = [];
    // Vueio's engine runs one job at a time, and Motion Fast takes two starts a minute; the cloud films two clips at once.
    await eachLimit(plan.shots, plan.engine === "engine" || plan.engine === "fast" ? 1 : 2, async (shot, k) => {
      const tag = n > 1 ? `Clip ${k + 1} of ${n}` : "The clip";
      try {
        o.say(`${tag}: filming with ${ENGINE_LABEL[plan.engine]}…`);
        const r = await transferShot(ctx, k, shot);
        const used = creditsFor(plan.engine, req.quality, r.seconds);
        if (used < shot.credits) await o.refund(shot.credits - used);
        const src = await db().get<MediaItem>("media", shot.clip.mediaId);
        const item = await save(`motion-${req.workflow}-${k + 1}-${motionSlug((src?.name ?? "clip").replace(/\.[a-z0-9]+$/i, ""))}.mp4`, r.file);
        done[k] = { file: r.file, item };
        o.say(`${tag}: done.`);
      } catch (e) {
        console.warn(`[motion] ${tag} failed: ${(e as Error).message.slice(0, 300)}`);
        failures.push({ k, why: userMessage(e) });
        await o.refund(shot.credits);
      }
    });
    const failed = failures.sort((a, b) => a.k - b.k).map((f) => `Clip ${f.k + 1}: ${f.why}`);
    const ok = done.filter((x): x is { file: string; item: MediaItem } => !!x);
    if (!ok.length) throw new MediaGenError(n > 1 ? `None of the clips could be filmed. ${failed[0]}` : (failures[0]?.why ?? "The clip couldn't be filmed."));
    const saved = ok.map((x) => x.item);
    if ((ok.length > 1 && req.join) || soundtrack) {
      o.say(ok.length > 1 ? "Cutting the shots together…" : "Laying the soundtrack under the shot…");
      try {
        const cut = path.join(dir, "cut.mp4");
        await cutTogether(ok.map((x) => x.file), cut, { frame: req.frame, soundtrack, keepSound: req.keepSound });
        saved.push(await save(`motion-cut-${title}.mp4`, cut));
      } catch (e) {
        console.warn(`[motion] cut failed: ${(e as Error).message.slice(0, 300)}`);
        failed.push(`The joined video: ${userMessage(e)}`);
      }
    }
    const s = saved.length === 1 ? "" : "s";
    const message = `Saved ${saved.length} video${s} to your Media Library${failed.length ? `. Not made: ${failed.join(" ")} Credits for clips that weren't filmed came back.` : "."}`;
    return { saved, failed, message };
  });
}
