import { authed, body, fail, ok } from "@/lib/http-api";
import { db } from "@/lib/db";
import { getSettings, log, savePost } from "@/lib/repo";
import type { MediaItem } from "@/lib/types";
import { videoToPost } from "@/lib/vueio-video";

export const dynamic = "force-dynamic";

/**
 * "Post it": a draft post with this video attached. The person writes the caption, picks when, and schedules it;
 * accounts that need approval go to the admin's review queue first, as with every post.
 */
export const POST = authed(async (req) => {
  const b = await body<{ id?: string; platform?: string; caption?: string }>(req);
  const item = await db().get<MediaItem>("media", String(b.id ?? ""));
  if (!item || item.kind !== "video") return fail("That video wasn't found in your Media Library.", 404);
  const post = videoToPost(item, { platform: b.platform, caption: b.caption }, await getSettings());
  await savePost(post);
  await log("info", "generate", `Video from the Media Library saved as a ${post.platform} draft`, { platform: post.platform });
  return ok({ post, href: `/post/${post.id}` });
});
