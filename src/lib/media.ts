import "server-only";
import { createHmac, timingSafeEqual } from "crypto";
import { promises as fs } from "fs";
import os from "os";
import path from "path";
import { createClient } from "@supabase/supabase-js";
import { db, asUser } from "./db";
import type { MediaItem } from "./types";
import { nowIso, uid } from "./utils";
import { blobDelete, blobDownload, blobDownloadToFile, blobReady, blobUpload, blobUploadFile } from "./azure-blob";
import { brandable, brandImage, brandVideo, ownerWatermarkFree } from "./watermark";

/**
 * Media library: images and videos users upload to attach to posts.
 * Files live in Azure Blob Storage when a storage account is connected (src/lib/azure-blob.ts), else in Supabase Storage
 * (bucket "media") when Supabase is configured, otherwise in ./.data/uploads. Each file remembers where it went, so
 * files kept before a storage account was connected keep working.
 * Platforms like Instagram fetch images by URL, so each file can be served through a signed, expiring link.
 */
export const ALLOWED_TYPES: Record<string, { ext: string; kind: MediaItem["kind"] }> = {
  "image/jpeg": { ext: "jpg", kind: "image" },
  "image/png": { ext: "png", kind: "image" },
  "image/webp": { ext: "webp", kind: "image" },
  "image/gif": { ext: "gif", kind: "image" },
  "video/mp4": { ext: "mp4", kind: "video" },
  "video/quicktime": { ext: "mov", kind: "video" },
  "video/webm": { ext: "webm", kind: "video" },
  // Voice lines, music and sound for the Film Engine (Seedance lip-syncs to them).
  "audio/mpeg": { ext: "mp3", kind: "audio" },
  "audio/wav": { ext: "wav", kind: "audio" },
  "audio/x-wav": { ext: "wav", kind: "audio" },
  "audio/mp4": { ext: "m4a", kind: "audio" },
  "audio/x-m4a": { ext: "m4a", kind: "audio" },
  // Recorded in the browser (My Voices).
  "audio/webm": { ext: "webm", kind: "audio" },
  "audio/ogg": { ext: "ogg", kind: "audio" },
};
/** Largest file a person can upload or link (MAX_UPLOAD_MB, 2 GB by default). Videos Vueio makes itself have no cap. */
export const MAX_FILE_BYTES = Math.max(1, Number(process.env.MAX_UPLOAD_MB) || 2048) * 1024 * 1024;
export const MAX_FILE_LABEL = MAX_FILE_BYTES >= 1024 ** 3 ? `${+(MAX_FILE_BYTES / 1024 ** 3).toFixed(1)} GB` : `${Math.round(MAX_FILE_BYTES / 1024 ** 2)} MB`;

const supa = () =>
  process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
    ? createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
    : null;
const localDir = (owner: string) => path.join(process.env.DATA_DIR || path.join(process.cwd(), ".data"), "uploads", owner.replace(/[^\w-]/g, ""));

/** A stored file: a Media Library item, or the watermarked copy kept beside it. */
export type StoredFile = Pick<MediaItem, "storagePath" | "store">;
type Store = NonNullable<MediaItem["store"]>;

/** Saves bytes at `storagePath` in the store in use: Azure Blob Storage, Supabase Storage or this server's disk. */
async function putBytes(storagePath: string, bytes: Buffer, type: string): Promise<Store> {
  const sb = supa();
  if (await blobReady()) {
    await blobUpload(storagePath, bytes, type);
    return "azure";
  }
  if (sb) {
    const { error } = await sb.storage.from("media").upload(storagePath, bytes, { contentType: type, upsert: false });
    if (error) throw new Error(`Upload failed: ${error.message}`);
    return "supabase";
  }
  const [owner, fileName] = storagePath.split("/");
  await fs.mkdir(localDir(owner), { recursive: true });
  await fs.writeFile(path.join(localDir(owner), fileName), bytes);
  return "local";
}

/** Saves a file that's on disk without reading it into memory: sent to Azure in blocks, or moved into the uploads folder. */
async function putPath(storagePath: string, file: string, type: string): Promise<Store> {
  if (await blobReady()) {
    await blobUploadFile(storagePath, file, type);
    return "azure";
  }
  if (supa()) return putBytes(storagePath, await fs.readFile(file), type);
  const [owner, fileName] = storagePath.split("/");
  await fs.mkdir(localDir(owner), { recursive: true });
  const dest = path.join(localDir(owner), fileName);
  await fs.rename(file, dest).catch(async () => fs.copyFile(file, dest));
  return "local";
}

/**
 * The watermarked copy of a file Vueio just made (src/lib/watermark.ts), saved beside the original, when the owner's
 * plan carries the watermark. A failure never costs the person their file: it's logged and the original is kept.
 */
async function brandedCopy(owner: string, id: string, type: string, src: { bytes: Buffer } | { path: string }): Promise<MediaItem["branded"]> {
  if (!brandable(type)) return undefined;
  const started = Date.now();
  try {
    if (await ownerWatermarkFree(owner)) return undefined;
    const ext = ALLOWED_TYPES[type].ext;
    const storagePath = `${owner}/${id}.vueio.${ext}`;
    if (type.startsWith("image/")) {
      const bytes = await brandImage("bytes" in src ? src.bytes : await fs.readFile(src.path), type);
      return { storagePath, store: await putBytes(storagePath, bytes, type), size: bytes.length, type };
    }
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "vueio-wm-"));
    try {
      const input = "path" in src ? src.path : path.join(dir, `in.${ext}`);
      if ("bytes" in src) await fs.writeFile(input, src.bytes);
      const out = path.join(dir, `out.${ext}`);
      const { durationSec } = await brandVideo(input, out);
      const size = (await fs.stat(out)).size;
      return { storagePath, store: await putPath(storagePath, out, type), size, type, durationSec };
    } finally {
      await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
    }
  } catch (e) {
    console.error(`[watermark] couldn't make the watermarked copy of ${id} (${type}): ${(e as Error).message.slice(0, 500)}`);
    return undefined;
  } finally {
    const s = Math.round((Date.now() - started) / 1000);
    if (s >= 20) console.info(`[watermark] ${id}: watermarked copy took ${s} s`);
  }
}

/**
 * Keeps a file in the Media Library. `made` marks a file Vueio made (a render, a picture, a film), which also gets
 * a watermarked copy while the owner's plan carries the watermark; uploads leave it unset.
 */
export async function storeFile(owner: string, file: { name: string; type: string; bytes: Buffer }, opts: { uncapped?: boolean; mature?: boolean; made?: boolean } = {}): Promise<MediaItem> {
  const t = ALLOWED_TYPES[file.type];
  if (!t) throw new Error("That file type isn't supported. Use JPG, PNG, WebP, GIF, MP4, MOV, MP3, WAV, M4A, WebM or OGG.");
  if (!opts.uncapped && file.bytes.length > MAX_FILE_BYTES) throw new Error(`Files can be up to ${MAX_FILE_LABEL}.`);
  const id = uid("med");
  const storagePath = `${owner}/${id}.${t.ext}`;
  const store = await putBytes(storagePath, file.bytes, file.type);
  const branded = opts.made ? await brandedCopy(owner, id, file.type, { bytes: file.bytes }) : undefined;
  const item: MediaItem = {
    id,
    name: file.name.slice(0, 160),
    type: file.type,
    size: file.bytes.length,
    kind: t.kind,
    storagePath,
    store,
    createdAt: nowIso(),
    ...(opts.mature ? { mature: true } : {}),
    ...(opts.made ? { made: true } : {}),
    ...(branded ? { branded } : {}),
  };
  await db().upsert("media", item);
  return item;
}

/**
 * Keeps a file that's already on this server's disk (a long movie Vueio just made) without reading it into
 * memory: sent to Azure in blocks, or moved into the uploads folder. Only Vueio's own renders use this. `mature`
 * marks a Mature (18+) video, which is never posted automatically (src/lib/publisher.ts); `made` as in storeFile.
 */
export async function storeFilePath(owner: string, file: { name: string; type: string; path: string }, opts: { mature?: boolean; made?: boolean } = {}): Promise<MediaItem> {
  const t = ALLOWED_TYPES[file.type];
  if (!t) throw new Error("That file type isn't supported.");
  const id = uid("med");
  const storagePath = `${owner}/${id}.${t.ext}`;
  const size = (await fs.stat(file.path)).size;
  // The watermarked copy is made from the render before the render itself is moved into storage.
  const branded = opts.made ? await brandedCopy(owner, id, file.type, { path: file.path }) : undefined;
  const store = await putPath(storagePath, file.path, file.type);
  const item: MediaItem = {
    id,
    name: file.name.slice(0, 160),
    type: file.type,
    size,
    kind: t.kind,
    storagePath,
    store,
    createdAt: nowIso(),
    ...(opts.mature ? { mature: true } : {}),
    ...(opts.made ? { made: true } : {}),
    ...(branded ? { branded } : {}),
  };
  await db().upsert("media", item);
  return item;
}

/** Whether any of these Media Library items is a Mature (18+) video (see src/lib/mature-video.ts). */
export async function hasMatureMedia(mediaIds: string[] | undefined): Promise<boolean> {
  for (const id of mediaIds ?? []) if ((await db().get<MediaItem>("media", id))?.mature) return true;
  return false;
}

/** Where a file is kept (older files don't say: Supabase when it's set up, otherwise this server's disk). */
export const storeOf = (item: StoredFile): Store => item.store ?? (supa() ? "supabase" : "local");

/** The path of a file kept on this server's disk. */
export function localPath(item: StoredFile) {
  const [owner, fileName] = item.storagePath.split("/");
  return path.join(localDir(owner), fileName);
}

/** Copies a file to `dest` on disk without holding it in memory (for long videos). */
export async function copyToFile(item: StoredFile, dest: string) {
  const s = storeOf(item);
  if (s === "azure") return blobDownloadToFile(item.storagePath, dest);
  if (s === "local") return fs.copyFile(localPath(item), dest);
  await fs.writeFile(dest, await readFile(item));
}

export async function readFile(item: StoredFile): Promise<Buffer> {
  if (storeOf(item) === "azure") return blobDownload(item.storagePath);
  const sb = storeOf(item) === "supabase" ? supa() : null;
  if (sb) {
    const { data, error } = await sb.storage.from("media").download(item.storagePath);
    if (error || !data) throw new Error("File not found.");
    return Buffer.from(await data.arrayBuffer());
  }
  const [owner, fileName] = item.storagePath.split("/");
  return fs.readFile(path.join(localDir(owner), fileName));
}

async function removeStored(item: StoredFile) {
  const sb = storeOf(item) === "supabase" ? supa() : null;
  if (storeOf(item) === "azure") await blobDelete(item.storagePath);
  else if (sb) await sb.storage.from("media").remove([item.storagePath]);
  else {
    const [owner, fileName] = item.storagePath.split("/");
    await fs.rm(path.join(localDir(owner), fileName), { force: true });
  }
}

export async function deleteFile(item: MediaItem) {
  await removeStored(item);
  if (item.branded) await removeStored(item.branded).catch((e) => console.warn(`[media] couldn't delete the watermarked copy of ${item.id}: ${(e as Error).message.slice(0, 200)}`));
  await db().remove("media", item.id);
}

/**
 * The file people and platforms get (players, downloads, posts, exports): the watermarked copy while the owner's plan
 * carries the watermark, otherwise the original. Vueio's own tools keep reading the original with readFile.
 */
export async function publicFile(item: MediaItem, owner = item.storagePath.split("/")[0]): Promise<{ file: StoredFile; type: string; size: number; durationSec?: number; branded: boolean }> {
  if (item.branded && !(await ownerWatermarkFree(owner))) return { file: item.branded, type: item.branded.type, size: item.branded.size, durationSec: item.branded.durationSec, branded: true };
  return { file: item, type: item.type, size: item.size, durationSec: item.durationSec, branded: false };
}

/** The bytes of publicFile(item). */
export const readPublic = async (item: MediaItem) => readFile((await publicFile(item)).file);

export const listMedia = () => db().all<MediaItem>("media", 5000);

/* Finished videos hosted outside the app (Claude's content inbox keeps episodes on GitHub). */

/** Returns the URL when it is an https MP4 on a host the app trusts, otherwise null. */
export function trustedVideoUrl(u: unknown): string | null {
  if (typeof u !== "string" || !u.trim()) return null;
  try {
    const url = new URL(u.trim());
    const hosts = ["raw.githubusercontent.com"];
    try {
      if (process.env.CONTENT_INBOX_URL) hosts.push(new URL(process.env.CONTENT_INBOX_URL).host);
    } catch {
      /* ignore a malformed inbox URL */
    }
    if (url.protocol !== "https:" || !hosts.includes(url.host) || !/\.mp4$/i.test(url.pathname)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** Refuses to fill the server's disk: keeps at least 150 MB free for the database and renders. */
async function ensureSpace(need: number) {
  const dir = process.env.DATA_DIR || path.join(process.cwd(), ".data");
  let free: number | null = null;
  try {
    await fs.mkdir(dir, { recursive: true });
    const st = await fs.statfs(dir);
    free = st.bavail * st.bsize;
  } catch {
    free = null; // statfs unsupported: don't block
  }
  if (free !== null && free - need < 150 * 1024 * 1024) {
    throw new Error("The server's storage is almost full, so the video wasn't saved. Delete old videos in the Media Library or add storage.");
  }
}

/**
 * Downloads a remote MP4 into the Media Library once and returns it. Every post that uses the same URL
 * (e.g. the Instagram and Facebook drafts of one episode) shares the stored copy.
 */
export async function remoteVideoMedia(owner: string, rawUrl: string): Promise<MediaItem> {
  const url = trustedVideoUrl(rawUrl);
  if (!url) throw new Error("That video link isn't from a trusted host.");
  const existing = (await listMedia()).find((m) => m.kind === "video" && m.sourceUrl === url);
  if (existing) return existing;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 180_000);
  let bytes: Buffer;
  try {
    const res = await fetch(url, { signal: ctrl.signal, cache: "no-store" });
    if (!res.ok) throw new Error(`Couldn't download the video (HTTP ${res.status}).`);
    const len = Number(res.headers.get("content-length") ?? 0);
    if (len > MAX_FILE_BYTES) throw new Error(`The video is over ${MAX_FILE_LABEL}.`);
    bytes = Buffer.from(await res.arrayBuffer());
  } finally {
    clearTimeout(timer);
  }
  if (!supa() && !(await blobReady())) await ensureSpace(bytes.length);
  const name = decodeURIComponent(url.split("/").pop() || "video.mp4");
  const item = await storeFile(owner, { name, type: "video/mp4", bytes });
  item.sourceUrl = url;
  item.rendered = true;
  await db().upsert("media", item);
  return item;
}
export const usedBytes = async () => (await listMedia()).reduce((s, m) => s + m.size, 0);

/* Signed public links (HMAC with the app's encryption key). */
const signKey = () => {
  const k = process.env.ENCRYPTION_KEY;
  if (!k) throw new Error("ENCRYPTION_KEY is missing.");
  return `media:${k}`;
};
const sig = (owner: string, id: string, exp: number, variant = "") => createHmac("sha256", signKey()).update(`${owner}/${id}/${exp}${variant ? `/${variant}` : ""}`).digest("base64url");

/**
 * A signed, expiring link to a file. It serves what publicFile picks (the watermarked copy on plans that carry the
 * watermark). `original` links serve the original; only the server makes them, for services that study a video
 * (Video Indexer), and the signature covers the choice, so a link can't be edited into one.
 */
export function signedUrl(owner: string, id: string, ttlSec = 7 * 86400, opts: { original?: boolean } = {}) {
  const base = (process.env.APP_URL ?? "").replace(/\/$/, "");
  const exp = Math.floor(Date.now() / 1000) + ttlSec;
  const v = opts.original ? "o" : "";
  return `${base}/api/media/file/${owner}/${id}?exp=${exp}${v ? `&v=${v}` : ""}&sig=${sig(owner, id, exp, v)}`;
}

export function verifySignature(owner: string, id: string, exp: string | null, s: string | null, variant: string | null = null) {
  if (!exp || !s || Number(exp) < Date.now() / 1000) return false;
  if (variant && variant !== "o") return false;
  const want = Buffer.from(sig(owner, id, Number(exp), variant ?? ""));
  const got = Buffer.from(s);
  return want.length === got.length && timingSafeEqual(want, got);
}

/** Public signed links to every attached picture, in order (up to 10, the most a carousel takes). */
export async function imageUrls(owner: string, mediaIds: string[]) {
  return asUser(owner, async () => {
    const out: string[] = [];
    for (const id of mediaIds) {
      const m = await db().get<MediaItem>("media", id);
      if (m?.kind === "image") out.push(signedUrl(owner, m.id, 2 * 86400));
      if (out.length >= 10) break;
    }
    return out;
  });
}

/** Public https URL of the first image attached to a post. */
export async function firstImageUrl(owner: string, mediaIds: string[]) {
  return asUser(owner, async () => {
    for (const id of mediaIds) {
      const m = await db().get<MediaItem>("media", id);
      if (m?.kind === "image") return signedUrl(owner, m.id);
    }
    return null;
  });
}
