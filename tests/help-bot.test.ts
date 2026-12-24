import { describe, expect, it } from "vitest";
import { HELPERS, HELP_HISTORY_TURNS, HELP_PAGES, cannedAnswer, cleanHistory, helperFor, helpSystemPrompt, helpUserMessage } from "@/lib/help-bot";
import { PLANS } from "@/lib/plans";
import { SECTIONS } from "@/lib/nav";

describe("help bots", () => {
  it("has its own helper for every plan", () => {
    for (const p of PLANS) {
      const h = HELPERS[p.id];
      expect(h, p.id).toBeTruthy();
      expect(h.plan).toBe(p.id);
      expect(h.suggestions.length).toBeGreaterThanOrEqual(3);
      expect(h.dailyLimit).toBeGreaterThan(0);
    }
    expect(new Set(PLANS.map((p) => HELPERS[p.id].name)).size).toBe(PLANS.length);
    // Bigger plans get at least as many free questions.
    const limits = PLANS.map((p) => HELPERS[p.id].dailyLimit);
    expect([...limits].sort((a, b) => a - b)).toEqual(limits);
  });

  it("falls back to the Free helper for an unknown plan", () => {
    expect(helperFor(undefined).plan).toBe("free");
    expect(helperFor("nonsense").plan).toBe("free");
    expect(helperFor("pro").name).toBe(HELPERS.pro.name);
  });

  it("tells each helper the real facts of its own plan and to write simply", () => {
    for (const p of PLANS) {
      const sys = helpSystemPrompt(p.id, "/calendar");
      expect(sys).toContain(HELPERS[p.id].name);
      expect(sys).toContain(`Their plan: ${p.name}`);
      expect(sys).toContain(`${p.credits.toLocaleString("en-US")} AI credits a month`);
      expect(sys).toMatch(/4th to 5th grade/);
      expect(sys).toContain("/calendar");
    }
  });

  it("only links to pages that exist in the menu", () => {
    const known = new Set(SECTIONS.flatMap((s) => [s.href, ...s.tools.map((t) => t.href)]));
    for (const p of HELP_PAGES) expect(known.has(p.href), p.href).toBe(true);
    // Every link a built-in answer gives is one of those pages.
    const questions = ["password", "cancel", "upgrade", "credits", "watermark", "link tiktok", "schedule", "replies", "repurpose", "niche", "movie", "voice", "picture", "video", "post", "where are my files", "stop", "???"];
    const allowed = new Set(HELP_PAGES.map((p) => p.href));
    for (const plan of PLANS) {
      for (const q of questions) {
        const a = cannedAnswer(q, plan.id);
        expect(a.length, q).toBeGreaterThan(20);
        for (const m of a.matchAll(/\]\((\/[^)]*)\)/g)) expect(allowed.has(m[1]), `${q}: ${m[1]}`).toBe(true);
      }
    }
  });

  it("answers by plan: an upgrade hint on smaller plans, none on Unlimited", () => {
    expect(cannedAnswer("remove the watermark", "free")).toMatch(/Unlimited plan \(\$99/);
    expect(cannedAnswer("remove the watermark", "unlimited")).toMatch(/no Vueio watermark/);
    expect(cannedAnswer("auto replies to comments", "creator")).toMatch(/Pro plan/);
    expect(cannedAnswer("auto replies to comments", "pro")).not.toMatch(/plan \(\$/);
    expect(cannedAnswer("how do I upgrade", "unlimited")).toMatch(/top plan/);
  });

  it("has a real built-in answer for every suggested question", () => {
    const fallback = cannedAnswer("???", "free");
    for (const p of PLANS) for (const q of HELPERS[p.id].suggestions) expect(cannedAnswer(q, p.id), `${p.id}: ${q}`).not.toBe(fallback);
    expect(cannedAnswer("Set how many posts go out each day", "unlimited")).toMatch(/any number/);
    expect(cannedAnswer("Write a long 8 to 10 minute script", "pro")).toMatch(/Story Studio/);
  });

  it("keeps only clean, recent chat turns", () => {
    const junk = [{ from: "you", text: "a" }, { from: "hacker", text: "b" }, null, "x", { from: "helper", text: 5 }, ...Array.from({ length: 10 }, (_, i) => ({ from: "helper", text: `t${i}` }))];
    const h = cleanHistory(junk);
    expect(h.length).toBe(HELP_HISTORY_TURNS);
    expect(h.every((t) => t.from === "you" || t.from === "helper")).toBe(true);
    expect(cleanHistory("nope")).toEqual([]);
    expect(helpUserMessage("and then?", [{ from: "you", text: "how do I post" }])).toContain("Them: how do I post");
  });
});
