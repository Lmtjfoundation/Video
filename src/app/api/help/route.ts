import { authed, body, fail, ok } from "@/lib/http-api";
import { claude } from "@/lib/llm";
import { HELP_MAX_QUESTION, HELPERS, cannedAnswer, cleanHistory, helperFor, helpSystemPrompt, helpUserMessage } from "@/lib/help-bot";
import type { PlanId } from "@/lib/plans";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Questions asked today, per person (this server's memory; it resets each day and on restart). */
const asked = new Map<string, { day: string; n: number }>();
const today = () => new Date().toISOString().slice(0, 10);

/**
 * The help bot. Each plan has its own helper (src/lib/help-bot.ts) that knows only what that plan includes.
 * Help never uses AI credits. When the AI writer can't answer, or the day's free questions are used up, the helper
 * answers from its built-in answers instead, so nobody is left without help.
 *
 * The owner can try any plan's helper (`plan`), to check what subscribers see.
 */
export const POST = authed(async (req, user) => {
  const b = await body<{ question?: string; history?: unknown; page?: string; plan?: PlanId }>(req);
  const question = String(b.question ?? "").trim().slice(0, HELP_MAX_QUESTION);
  if (!question) return fail("Type a question first.");
  const planId = user.role === "admin" && b.plan && b.plan in HELPERS ? b.plan : user.plan;
  const helper = helperFor(planId);
  const page = typeof b.page === "string" ? b.page : undefined;

  const day = today();
  const count = asked.get(user.id);
  const n = count && count.day === day ? count.n + 1 : 1;
  asked.set(user.id, { day, n });
  if (n > helper.dailyLimit && user.role !== "admin") {
    return ok({ answer: cannedAnswer(question, planId), helper: helper.name, offline: true, note: "You asked a lot of questions today, so I'm using my quick answers until tomorrow." });
  }

  try {
    const answer = await claude({ system: helpSystemPrompt(planId, page), user: helpUserMessage(question, cleanHistory(b.history)), maxTokens: 450, temperature: 0.4 });
    const text = answer.trim();
    if (!text) throw new Error("empty answer");
    return ok({ answer: text, helper: helper.name, offline: false });
  } catch (e) {
    console.warn(`[help] AI answer failed (${(e as Error).message.slice(0, 160)}); using the built-in answer.`);
    return ok({ answer: cannedAnswer(question, planId), helper: helper.name, offline: true });
  }
});
