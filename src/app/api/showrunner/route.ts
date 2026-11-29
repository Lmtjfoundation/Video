import { authed, body, fail, ok } from "@/lib/http-api";
import { withCredits } from "@/lib/credits";
import { CREDIT_COST } from "@/lib/plans";
import { log } from "@/lib/repo";
import { EPISODE_ASPECTS, EPISODE_LENGTHS, type EpisodeAspect, type EpisodeLength } from "@/lib/episode-studio/plan";
import { allSrShots, SHOWRUNNER_KINDS, totalSeconds, type ShowrunnerKind, type ShowrunnerPackage } from "@/lib/showrunner/doc";
import { deletePackage, getPackage, listPackages, MAX_PACKAGES, savePackage, writePackage } from "@/lib/showrunner/write";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** A long or series package is about twice the writing of a short video. */
const cost = (kind: ShowrunnerKind, length: EpisodeLength) => (kind === "series" || length === "episode" ? CREDIT_COST.filmDevelopLong : CREDIT_COST.filmDevelop);

const summary = (p: ShowrunnerPackage) => ({ id: p.id, kind: p.kind, title: p.title, logline: p.logline, shots: allSrShots(p).length, seconds: Math.round(totalSeconds(p)), aspect: p.aspect, createdAt: p.createdAt });

/** Your Writers Room packages (summaries), or one in full with ?id=. */
export const GET = authed(async (req) => {
  const id = new URL(req.url).searchParams.get("id");
  if (id) {
    const p = await getPackage(id);
    return p ? ok({ package: p }) : fail("That package wasn't found.", 404);
  }
  return ok({
    packages: (await listPackages()).map(summary),
    lengths: Object.entries(EPISODE_LENGTHS).map(([k, l]) => ({ id: k, label: l.label, credits: { video: cost("video", k as EpisodeLength), series: cost("series", k as EpisodeLength) } })),
    max: MAX_PACKAGES,
  });
});

type Body = { action?: "write" | "delete"; id?: string; prompt?: string; kind?: ShowrunnerKind; length?: EpisodeLength; aspect?: EpisodeAspect };

export const POST = authed(async (req) => {
  const b = await body<Body>(req);
  if (b.action === "delete") {
    if (!b.id) return fail("Which package?");
    await deletePackage(String(b.id));
    return ok({ deleted: true });
  }
  const prompt = String(b.prompt ?? "").trim();
  if (prompt.length < 8) return fail("Give the writers' room an idea: a sentence is enough.");
  if (prompt.length > 4000) return fail("Keep the idea under 4,000 characters.");
  const kind: ShowrunnerKind = SHOWRUNNER_KINDS.includes(b.kind as ShowrunnerKind) ? (b.kind as ShowrunnerKind) : "video";
  const length: EpisodeLength = b.length && b.length in EPISODE_LENGTHS ? b.length : "short";
  const aspect: EpisodeAspect = b.aspect && (EPISODE_ASPECTS as readonly string[]).includes(b.aspect) ? b.aspect : "9:16";
  const p = await withCredits(cost(kind, length), () => writePackage({ prompt, kind, length, aspect }));
  await savePackage(p);
  await log("info", "generate", `Writers Room wrote “${p.title}” (${allSrShots(p).length} shots)`);
  return ok({ package: p, summary: summary(p) });
});
