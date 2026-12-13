import { authed, fail } from "@/lib/http-api";
import { db } from "@/lib/db";
import { keyFrame } from "@/lib/video-indexer";

export const dynamic = "force-dynamic";

/** A key frame of one of the person's studies (Video Indexer serves it only with an access token, so Vueio fetches it). */
export const GET = authed(async (req) => {
  const q = new URL(req.url).searchParams;
  const id = q.get("id") ?? "";
  const t = q.get("t") ?? "";
  if (!/^[\w-]{4,80}$/.test(id) || !/^[\w-]{4,80}$/.test(t)) return fail("Bad key frame.", 400);
  const row = await db().get<{ id: string; value: { study?: { shots?: { thumb?: string }[] } } }>("kv", `study:${id}`);
  if (!row?.value?.study?.shots?.some((s) => s.thumb === t)) return fail("Key frame not found.", 404);
  const res = await keyFrame(id, t);
  if (!res.ok) return fail("Video Indexer didn't return this key frame.", 502);
  const full = Buffer.from(await res.arrayBuffer());
  // Key frames arrive at the video's full size (about 125 KB each); the page shows them 96–160 px wide.
  const small = await import("sharp")
    .then(({ default: sharp }) => sharp(full).resize({ width: 320, withoutEnlargement: true }).jpeg({ quality: 80, mozjpeg: true }).toBuffer())
    .catch(() => full);
  return new Response(new Uint8Array(small), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=86400" } });
});
