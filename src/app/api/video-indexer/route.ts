import { authed, body, fail, ok } from "@/lib/http-api";
import { refundCredits, spendCredits } from "@/lib/auth";
import { db } from "@/lib/db";
import { signedUrl } from "@/lib/media";
import { CREDIT_COST } from "@/lib/plans";
import { log } from "@/lib/repo";
import { mediaDuration } from "@/lib/render";
import type { MediaItem } from "@/lib/types";
import { nowIso } from "@/lib/utils";
import { deleteIndexedVideo, indexerReady, indexVideo, IndexerError, MAX_STUDY_SECONDS, videoIndex } from "@/lib/video-indexer";
import { episodeAspectFor, episodeLengthFor, formatBrief, studyFrom, type VideoStudy } from "@/lib/video-study";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * Study a Video: Azure AI Video Indexer studies a video from the person's Media Library (one they own or may use), and
 * Vueio reads its format (rhythm, hook, shot sizes, pacing, cards) for an original episode made the same way.
 * Each study is a row in the person's key-value store ("study:<Video Indexer id>").
 */
export interface StudyRecord {
  id: string;
  name: string;
  mediaId: string;
  state: string;
  progress?: string;
  credits: number;
  refunded?: boolean;
  error?: string;
  createdAt: string;
  updatedAt: string;
  study?: VideoStudy;
}

const KEY = (id: string) => `study:${id}`;
const listStudies = async () =>
  (await db().all<{ id: string; value: StudyRecord }>("kv"))
    .filter((r) => r.id.startsWith("study:") && r.value?.id)
    .map((r) => r.value)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
const getStudy = async (id: string) => (await db().get<{ id: string; value: StudyRecord }>("kv", KEY(id)))?.value ?? null;
const saveStudy = (r: StudyRecord) => db().upsert("kv", { id: KEY(r.id), value: { ...r, updatedAt: nowIso() } });
const done = (r: StudyRecord) => r.state === "Processed" || r.state === "Failed";

/** A study as the page shows it, with the brief Episode Studio is opened with. */
const view = (r: StudyRecord) => ({
  ...r,
  ...(r.study ? { brief: formatBrief(r.study), length: episodeLengthFor(r.study.duration), aspect: episodeAspectFor(r.study) } : {}),
});

/** Checks already under way, one per study, so two tabs asking at once can't refund a failed study twice. */
const checking = new Map<string, Promise<StudyRecord>>();

/** Asks Video Indexer how a study is going; keeps the format once it's done and gives the credits back if it failed. */
async function refresh(r: StudyRecord, userId: string): Promise<StudyRecord> {
  if (done(r)) return r;
  const running = checking.get(r.id);
  if (running) return running;
  const check = (async () => {
    const latest = await getStudy(r.id);
    if (!latest) return r; // deleted meanwhile: don't bring it back
    if (done(latest)) return latest;
    const s = await videoIndex(latest.id);
    latest.state = s.state;
    latest.progress = s.progress;
    if (s.state === "Processed" && s.index) latest.study = studyFrom(s.index);
    if (s.state === "Failed") {
      latest.error = s.failure || "Video Indexer couldn't study this video.";
      if (!latest.refunded && latest.credits) {
        await refundCredits(userId, latest.credits);
        latest.refunded = true;
      }
    }
    await saveStudy(latest);
    return latest;
  })().finally(() => checking.delete(r.id));
  checking.set(r.id, check);
  return check;
}

export const GET = authed(async (req, user) => {
  const id = new URL(req.url).searchParams.get("id");
  if (id) {
    const r = await getStudy(id);
    if (!r) return fail("Study not found.", 404);
    try {
      return ok({ study: view(await refresh(r, user.id)) });
    } catch (e) {
      return ok({ study: view(r), error: (e as Error).message });
    }
  }
  const videos = (await db().all<MediaItem>("media"))
    .filter((m) => m.kind === "video")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((m) => ({ id: m.id, name: m.name, durationSec: m.durationSec ?? null, createdAt: m.createdAt }));
  return ok({
    ready: await indexerReady(),
    creditsPerMinute: CREDIT_COST.studyMinute,
    maxMinutes: MAX_STUDY_SECONDS / 60,
    videos,
    studies: (await listStudies()).map(view),
  });
});

type Body = { action?: "start" | "delete"; mediaId?: string; id?: string; rights?: boolean };

export const POST = authed(async (req, user) => {
  const b = await body<Body>(req);
  if (b.action === "delete") {
    const r = b.id ? await getStudy(b.id) : null;
    if (!r) return fail("Study not found.", 404);
    try {
      await deleteIndexedVideo(r.id);
    } catch (e) {
      if (!(e instanceof IndexerError && e.status === 503)) return fail((e as Error).message, 502);
    }
    await db().remove("kv", KEY(r.id));
    return ok({ deleted: true });
  }

  if (!(await indexerReady())) return fail("Video Indexer isn't connected yet. An admin adds its account in Admin → Integrations.", 503);
  if (b.rights !== true) return fail("Confirm that you own this video or have permission to use it.");
  const media = b.mediaId ? await db().get<MediaItem>("media", b.mediaId) : null;
  if (!media || media.kind !== "video") return fail("Pick a video from your Media Library.", 404);

  // Video Indexer downloads the video from a signed link that lasts two days: the original, so the study sees the
  // video itself, not Vueio's watermark and end card.
  const url = signedUrl(user.id, media.id, 2 * 86400, { original: true });
  const seconds = media.durationSec || (await mediaDuration(url).catch(() => 0));
  if (!seconds) return fail("Couldn't read how long this video is. Try uploading it again.");
  if (seconds > MAX_STUDY_SECONDS) return fail(`Study videos up to ${MAX_STUDY_SECONDS / 60} minutes long. This one is ${Math.ceil(seconds / 60)} minutes.`);
  const credits = CREDIT_COST.studyMinute * Math.max(1, Math.ceil(seconds / 60));
  await spendCredits(user.id, credits);
  try {
    const { videoId, state } = await indexVideo({ url, name: media.name, externalId: `vueio:${media.id}` });
    const now = nowIso();
    const r: StudyRecord = { id: videoId, name: media.name, mediaId: media.id, state, credits, createdAt: now, updatedAt: now };
    await saveStudy(r);
    await log("info", "generate", `Video Indexer is studying "${media.name}"`, { videoId, credits });
    return ok({ study: view(r) });
  } catch (e) {
    await refundCredits(user.id, credits);
    return fail((e as Error).message, e instanceof IndexerError && e.status === 503 ? 503 : 502);
  }
});
