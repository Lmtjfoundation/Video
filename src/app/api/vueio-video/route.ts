import { authed, body, fail, ok } from "@/lib/http-api";
import { db } from "@/lib/db";
import type { MediaItem } from "@/lib/types";
import { spendCredits } from "@/lib/auth";
import { startJob } from "@/lib/jobs";
import { CREDIT_COST } from "@/lib/plans";
import { cleanVideoRefs, recentVueioVideos, VIDEO_ASPECTS, VIDEO_REFS, VIDEO_SECONDS, videoSeconds, vueioVideoCredits, vueioVideoJob, vueioVideoReady, type VideoAspect, type VueioVideoInput } from "@/lib/vueio-video";

export const dynamic = "force-dynamic";

/** Whether Vueio Video can film now, its prices and limits, and the person's latest clips. */
export const GET = authed(async (_req, user) => {
  const ready = await vueioVideoReady();
  return ok({
    ...ready,
    aspects: VIDEO_ASPECTS,
    seconds: VIDEO_SECONDS,
    refs: VIDEO_REFS,
    credits: { second: CREDIT_COST.klingSecond, soundSecond: CREDIT_COST.klingSoundSecond, picture: CREDIT_COST.aiImage },
    videos: await recentVueioVideos(user.id),
  });
});

/** Films one clip in the background. The credits are taken now and come back if it fails; the clip lands in My Media. */
export const POST = authed(async (req, user) => {
  const b = await body<Partial<VueioVideoInput>>(req);
  const prompt = String(b.prompt ?? "").trim();
  if (prompt.length < 8) return fail("Describe what happens in the video (a sentence or two).");
  const input: VueioVideoInput = {
    prompt: prompt.slice(0, 2500),
    aspect: VIDEO_ASPECTS.includes(b.aspect as VideoAspect) ? (b.aspect as VideoAspect) : "16:9",
    seconds: videoSeconds(Number(b.seconds)),
    sound: b.sound === true,
    startMediaId: b.startMediaId ? String(b.startMediaId) : undefined,
    endMediaId: b.endMediaId ? String(b.endMediaId) : undefined,
    avoid: b.avoid ? String(b.avoid).slice(0, 400) : undefined,
  };
  const refs = cleanVideoRefs(b.refs);
  if (refs.length && input.startMediaId) return fail("Reference pictures shape the opening frame Vueio paints. Remove the starting picture to use them, or remove the references.");
  if (refs.length) {
    const found = await Promise.all(refs.map((r) => db().get<MediaItem>("media", r.mediaId)));
    if (found.some((m) => !m || m.kind !== "image")) return fail("One of the reference pictures isn't in your Media Library.");
    input.refs = refs;
  }
  const { ready, pictures } = await vueioVideoReady();
  if (!ready) return fail("Vueio Video isn't switched on yet. The admin finishes setting it up in Admin → App settings → Integrations.", 503);
  if (!input.startMediaId && !pictures) return fail("Pick a starting picture: Vueio can't paint the opening frame right now.", 503);
  const credits = vueioVideoCredits(input);
  await spendCredits(user.id, credits);
  const job = await startJob(user.id, { kind: "video", title: `Video: ${input.prompt.slice(0, 70)}`, resume: { kind: "vueio-video", input: { ...input, credits } } }, vueioVideoJob(user.id, { ...input, credits }));
  return ok({ job, credits });
});
