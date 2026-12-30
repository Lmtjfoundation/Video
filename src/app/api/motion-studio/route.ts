import { authed, body, fail, ok, RequestError } from "@/lib/http-api";
import { refundCredits, spendCredits } from "@/lib/auth";
import { azureOnly, getIntegrations } from "@/lib/integrations";
import { startJob } from "@/lib/jobs";
import { log } from "@/lib/repo";
import { cleanMotionRequest, ENGINE_LABEL, MOTION_LIMITS, MOTION_RATES, motionTitle, planMotion } from "@/lib/motion-plan";
import { checkMotionMedia, motionAvailability, runMotion } from "@/lib/motion-studio";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Which motion engines are switched on, their prices and limits. Admins also get what to do to switch the rest on. */
export const GET = authed(async (_req, user) => {
  const avail = await motionAvailability();
  let setup: string | undefined;
  if (user.role === "admin" && !(avail.cloud && avail.engine && avail.engineSwap && avail.fast)) {
    const i = await getIntegrations();
    const notes: string[] = [];
    if (!avail.cloud) {
      const token = !!(i.replicateKey || process.env.REPLICATE_API_TOKEN);
      const tokenNote = token ? " A Replicate token is already saved." : " Also save a Replicate API token with billing set up in Admin → App settings → Integrations → Replicate.";
      const appWide = " Azure-only mode covers the whole app: with it off, other tools can use outside AI services too, and Replicate bills for each use.";
      // Azure-only mode is on when the Admin switch is on OR the server sets AZURE_ONLY; the switch can't undo the second.
      const fromServer = ["1", "true", "on"].includes((process.env.AZURE_ONLY ?? "").trim().toLowerCase());
      if (fromServer)
        notes.push(`Motion Pro, Animate and the cloud Swap and Director run on Replicate, which Azure-only mode keeps off. It is set by AZURE_ONLY=1 in the server's settings, so the "Azure only" switch can't turn it off by itself: remove that setting and restart the app, then turn off the switch in Admin → App settings → Integrations if it still shows on.${appWide}${tokenNote}`);
      else if (await azureOnly(i))
        notes.push(`Motion Pro, Animate and the cloud Swap and Director run on Replicate, which the "Azure only" switch keeps off. To use them, turn off "Azure only" in Admin → App settings → Integrations.${appWide}${tokenNote}`);
      // Not Azure-only, so the only thing missing is the token (ready means a token is saved).
      else notes.push("Motion Pro, Animate and the cloud Swap and Director run on Replicate: save a Replicate API token with billing set up in Admin → App settings → Integrations → Replicate.");
      if (avail.fast) notes.push("Until then, motion transfer films on Vueio Motion Fast, on your Azure Foundry resource.");
      if (avail.engine) notes.push(avail.engineSwap ? `Until then, ${avail.fast ? "" : "motion transfer, "}Character swap and Director film on Vueio Engine (up to 5 s a shot).` : avail.fast ? "" : "Until then, motion transfer films on Vueio Engine (up to 5 s a shot).");
    }
    if (avail.engine && !avail.engineSwap)
      notes.push("Character swap and Director on Vueio Engine need the GPU engine updated to this version: run engine/azure/install.sh again on the GPU machine (it fetches the engine and restarts it).");
    if (!avail.fast) notes.push("Vueio Motion Fast needs the MiniMax H3 Max model deployed on your Azure Foundry resource (as minimax-h3-max, or the name set in Admin → App settings → Integrations → Azure AI). It also works with \"Azure only\" on.");
    if (!avail.engine) notes.push("Vueio Engine needs the GPU engine connected in Admin → App settings → Integrations → Vueio Video Engine. It also works with \"Azure only\" on.");
    setup = notes.filter(Boolean).join(" ") || undefined;
  }
  return ok({ ...avail, rates: MOTION_RATES, limits: MOTION_LIMITS, setup });
});

/**
 * Starts a Motion Studio job in the background. The credits are taken now; a clip that can't be filmed gives its
 * credits back, and everything comes back if nothing could be filmed. Results land in the Media Library.
 */
export const POST = authed(async (req, user) => {
  const b = await body<Record<string, unknown>>(req);
  if (b.rights !== true) return fail("Confirm that you own these pictures, clips and sounds, or have permission from everyone in them.");
  const input = cleanMotionRequest(b);
  const avail = await motionAvailability();
  const plan = planMotion(input, avail);
  if (plan.problems.length) return fail(plan.problems[0], /switched on/.test(plan.problems[0]) ? 503 : 400);
  await checkMotionMedia(input).catch((e: Error) => {
    throw new RequestError(e.message);
  });
  await spendCredits(user.id, plan.credits);
  let kept = plan.credits;
  const refund = async (n: number) => {
    const back = Math.min(kept, Math.max(0, Math.round(n)));
    if (!back) return;
    kept -= back;
    await refundCredits(user.id, back);
  };
  const title = motionTitle(input);
  const job = await startJob(user.id, { kind: "footage", title }, async (say) => {
    try {
      const r = await runMotion(user.id, input, { say, refund, avail });
      await log("info", "generate", `${title}: ${r.saved.map((m) => m.name).join(", ")}`);
      return { href: "/media", message: r.message };
    } catch (e) {
      await refund(kept);
      throw e;
    }
  });
  return ok({ job, credits: plan.credits, engine: ENGINE_LABEL[plan.engine] });
});
