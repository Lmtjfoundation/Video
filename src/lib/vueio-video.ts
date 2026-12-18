import "server-only";
import sharp from "sharp";
import { klingClip, klingReady } from "./azure-kling";
import { db } from "./db";
import { finalizePost } from "./generate";
import type { Aspect, RefImage } from "./gemini-media";
import { listMedia, readFile, signedUrl, storeFile } from "./media";
import { makeImage, picturesReady } from "./pictures";
import { CREDIT_COST } from "./plans";
import { refundCredits } from "./auth";
import { wasInterrupted, type JobFn } from "./jobs";
import { kvGet, kvSet, log } from "./repo";
import { PLATFORMS, type MediaItem, type Platform, type Post, type Settings } from "./types";
import { nowIso, uid } from "./utils";

/**
 * Vueio Video: type what happens, or start from a picture, and get a cinematic clip with natural motion and, if wanted,
 * its own sound and speech. Members only ever see Vueio: the clip is filmed in the background by Kling V3 Pro on the
 * owner's Azure AI Foundry resource, the opening frame (when no picture is given) is painted by Vueio's picture maker,
 * and the finished MP4 lands in the person's Media Library, ready to post (and to review, for accounts that need it).
 */
export const VIDEO_ASPECTS = ["16:9", "9:16", "1:1"] as const satisfies readonly Aspect[];
export type VideoAspect = (typeof VIDEO_ASPECTS)[number];
export const VIDEO_SECONDS = { min: 3, max: 15, default: 5 } as const;
/** Every Vueio Video file starts with this, so the page can list the person's clips among their other media. */
export const VIDEO_PREFIX = "vueio-video-";

export interface VueioVideoInput {
  prompt: string;
  aspect: VideoAspect;
  seconds: number;
  /** Natural sound, and speech for any lines in quotes. */
  sound: boolean;
  /** A picture from the Media Library to start on; without it Vueio paints the opening frame. */
  startMediaId?: string;
  /** A picture from the Media Library to end on. */
  endMediaId?: string;
  /** What to keep out of the shot. */
  avoid?: string;
  /**
   * Reference pictures from the Media Library (up to VIDEO_REFS.max): characters, settings and looks. Without a
   * starting picture they shape the opening frame Vueio paints, which the camera then films.
   */
  refs?: VideoRef[];
}

export type VideoRefRole = "character" | "place" | "look";
export interface VideoRef {
  mediaId: string;
  role: VideoRefRole;
  /** A character's name, or a word on what to take from this picture. */
  note?: string;
}
export const VIDEO_REF_ROLES: readonly VideoRefRole[] = ["character", "place", "look"];
export const VIDEO_REFS = { max: 6 } as const;

/** The reference slots as sent by the page, kept to real ids, known roles, short notes and the slot limit. */
export function cleanVideoRefs(raw: unknown): VideoRef[] {
  if (!Array.isArray(raw)) return [];
  const out: VideoRef[] = [];
  const seen = new Set<string>();
  for (const r of raw) {
    const mediaId = String((r as VideoRef)?.mediaId ?? "").trim();
    if (!mediaId || seen.has(mediaId) || mediaId.length > 80) continue;
    seen.add(mediaId);
    const role = VIDEO_REF_ROLES.includes((r as VideoRef).role) ? (r as VideoRef).role : "character";
    const note = String((r as VideoRef).note ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
    out.push({ mediaId, role, ...(note ? { note } : {}) });
    if (out.length === VIDEO_REFS.max) break;
  }
  return out;
}

/** How the opening frame uses each reference, numbered in the order the pictures are sent. */
export function refBrief(refs: VideoRef[]): string {
  if (!refs.length) return "";
  let chars = 0;
  const lines = refs.map((r, i) => {
    const n = `Reference picture ${i + 1}`;
    if (r.role === "character") {
      chars++;
      const who = r.note || `Character ${chars}`;
      return `${n} is ${who}: keep exactly the same face, hair, body and clothes.`;
    }
    if (r.role === "place") return `${n} is the setting${r.note ? ` (${r.note})` : ""}: the scene takes place there.`;
    return `${n} is the look${r.note ? ` (${r.note})` : ""}: match its colour, light and style, not its content.`;
  });
  return ` ${lines.join(" ")}`;
}

/** Whole seconds, held to what the camera films. */
export const videoSeconds = (s: number) => Math.min(VIDEO_SECONDS.max, Math.max(VIDEO_SECONDS.min, Math.round(Number(s) || VIDEO_SECONDS.default)));

/** Credits for one clip: per second (more with sound), plus the opening frame when Vueio paints it. */
export function vueioVideoCredits(o: Pick<VueioVideoInput, "seconds" | "sound" | "startMediaId">) {
  return videoSeconds(o.seconds) * (o.sound ? CREDIT_COST.klingSoundSecond : CREDIT_COST.klingSecond) + (o.startMediaId ? 0 : CREDIT_COST.aiImage);
}

/** Whether clips can be made now, and whether Vueio can paint an opening frame (needed without a starting picture). */
export async function vueioVideoReady() {
  const [camera, pictures] = await Promise.all([klingReady(), picturesReady()]);
  return { ready: camera, pictures: !!pictures };
}

const PIXELS: Record<VideoAspect, [number, number]> = { "16:9": [1920, 1080], "9:16": [1080, 1920], "1:1": [1440, 1440] };

/** A picture cropped to the clip's shape (the camera films the shape of its first frame), as a JPEG. */
export async function frameTo(bytes: Buffer, aspect: VideoAspect): Promise<RefImage> {
  const [w, h] = PIXELS[aspect];
  const jpg = await sharp(bytes).rotate().resize(w, h, { fit: "cover", position: "attention" }).jpeg({ quality: 92 }).toBuffer();
  return { mimeType: "image/jpeg", base64: jpg.toString("base64") };
}

/** A reference picture kept whole (no crop), at most 1536 px on its long side, as a JPEG. */
async function frameRef(bytes: Buffer): Promise<RefImage> {
  const jpg = await sharp(bytes).rotate().resize(1536, 1536, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 90 }).toBuffer();
  return { mimeType: "image/jpeg", base64: jpg.toString("base64") };
}

async function picture(id: string, what: string): Promise<Buffer> {
  const m = await db().get<MediaItem>("media", id);
  if (!m || m.kind !== "image") throw new Error(`That ${what} wasn't found in your Media Library.`);
  return readFile(m);
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "clip";

/**
 * Films one clip and saves it to the Media Library. `jobId` keeps the camera's request id while it films, so a clip
 * cut off by a server restart is collected when the job picks up again instead of being paid for twice.
 */
export async function makeVueioVideo(userId: string, o: VueioVideoInput, say: (m: string) => void = () => {}, jobId?: string): Promise<MediaItem> {
  const prompt = o.prompt.trim().slice(0, 2500);
  const seconds = videoSeconds(o.seconds);
  const row = jobId ? `vueio-video:${jobId}` : "";
  const pending = row ? await kvGet<{ requestId: string }>(row) : null;

  let start: RefImage;
  if (o.startMediaId) start = await frameTo(await picture(o.startMediaId, "starting picture"), o.aspect);
  else if (pending) start = { mimeType: "image/jpeg", base64: "" }; // already filming: the frame was sent before the restart
  else {
    const refs = cleanVideoRefs(o.refs);
    say(refs.length ? `Painting the opening frame from your ${refs.length} reference picture${refs.length === 1 ? "" : "s"}…` : "Painting the opening frame…");
    const pics = await Promise.all(refs.map(async (r, i) => frameRef(await picture(r.mediaId, `reference picture ${i + 1}`))));
    const img = await makeImage({ prompt: `${prompt}. The opening frame of this shot as a cinematic film still: natural light, real textures, rich detail, no text or captions.${refBrief(refs)}`, refs: pics.length ? pics : undefined, aspect: o.aspect, size: "2K" });
    start = await frameTo(img.bytes, o.aspect);
  }
  const end = o.endMediaId && !pending ? await frameTo(await picture(o.endMediaId, "last picture"), o.aspect) : undefined;

  say(`Filming ${seconds} seconds${o.sound ? " with sound" : ""} (usually 3–7 minutes)…`);
  const mp4 = await klingClip({
    prompt: `${prompt}${o.sound ? "" : " No speech."}`,
    start,
    end,
    seconds,
    audio: o.sound,
    negative: o.avoid?.trim() ? `${o.avoid.trim().slice(0, 400)}, blur, distortion, low quality, text, subtitles, watermark` : undefined,
    requestId: pending?.requestId,
    onRequest: row ? (requestId) => kvSet(row, { requestId }) : undefined,
  });
  say("Saving to your Media Library…");
  const item = await storeFile(userId, { name: `${VIDEO_PREFIX}${slug(prompt.split(/\s+/).slice(0, 7).join(" "))}-${Date.now().toString(36)}.mp4`, type: "video/mp4", bytes: mp4 }, { uncapped: true, made: true });
  if (row) await kvSet(row, null);
  return item;
}

/** The person's Vueio Video clips, newest first, with links to play them. */
export async function recentVueioVideos(userId: string, limit = 12) {
  const items = (await listMedia()).filter((m) => m.kind === "video" && m.name.startsWith(VIDEO_PREFIX));
  return items
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit)
    .map((m) => ({ id: m.id, name: m.name, createdAt: m.createdAt, size: m.size, url: signedUrl(userId, m.id, 6 * 3600) }));
}

/** A draft post with a video from the Media Library attached, for the person to caption, schedule and (if needed) send to review. */
export function videoToPost(item: Pick<MediaItem, "id" | "name" | "mature">, o: { platform?: string; caption?: string }, settings: Settings): Post {
  const platform: Platform = PLATFORMS.includes(o.platform as Platform) && o.platform !== "webhook" ? (o.platform as Platform) : "tiktok";
  const caption = (o.caption ?? "").trim().slice(0, 2000);
  const title = caption.split(/\n/)[0].slice(0, 120) || item.name.replace(/\.[a-z0-9]+$/i, "").replace(new RegExp(`^${VIDEO_PREFIX}`), "").replace(/-[a-z0-9]+$/, "").replace(/-/g, " ").trim() || "New video";
  const t = nowIso();
  const post: Post = {
    id: uid("post"),
    platform,
    pillar: "ai_leverage",
    format: "caption",
    hook: title,
    body: caption,
    parts: [],
    hashtags: [],
    offerId: null,
    mediaIds: [item.id],
    // A Mature (18+) video: badged 18+ and never posted automatically (src/lib/publisher.ts).
    ...(item.mature ? { matureMedia: true } : {}),
    status: "draft",
    moneyScore: 0,
    revenue: { low: 0, high: 0, basis: "" },
    scoreNotes: [],
    safetyFlags: [],
    attempts: 0,
    createdAt: t,
    updatedAt: t,
  };
  return finalizePost(post, settings);
}

/** The background job for one clip; also picked up again after a server restart (src/lib/resumers.ts). */
export function vueioVideoJob(userId: string, input: VueioVideoInput & { credits: number }): JobFn {
  return async (say, ctx) => {
    try {
      const item = await makeVueioVideo(userId, input, say, ctx.jobId);
      await log("info", "generate", `Vueio Video made (${videoSeconds(input.seconds)}s${input.sound ? ", with sound" : ""})`);
      return { href: `/media?play=${item.id}`, message: "Your video is ready in your Media Library" };
    } catch (e) {
      if (!wasInterrupted(e) && input.credits) await refundCredits(userId, input.credits);
      throw e;
    }
  };
}
