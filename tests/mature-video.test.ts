import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "ghost-post-mature-video-"));
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || "0".repeat(64);
process.env.SETUP_CODE = "test-setup-code";
for (const k of ["SUPABASE_URL", "DATABASE_URL"]) delete process.env[k];

/** What the writers were asked, newest last; each answer comes from `answers`. */
const asked: { system: string }[] = [];
const answers: unknown[] = [];
vi.mock("@/lib/llm", async (orig) => ({
  ...(await orig<typeof import("@/lib/llm")>()),
  claudeJson: vi.fn(async (o: { system: string }) => {
    asked.push({ system: o.system });
    return answers.shift();
  }),
}));

import {
  applyMatureVideoConsent,
  MATURE_NEGATIVE,
  MATURE_PICTURE_RULE,
  MATURE_VIDEO_ADDON,
  matureSystem,
  NEVER_DEFAULT,
  NEVER_MATURE,
} from "@/lib/mature-video";
import { negativeFor, normalizePlan, omniPrompt, portraitPrompt, stillPrompt } from "@/lib/episode-studio/plan";
import type { Post } from "@/lib/types";

const rawPlan = () => ({
  series: "Late Checkout",
  title: "Room 214",
  logline: "Two exes book the same hotel room for a wedding weekend.",
  look: "warm 35mm, soft window light",
  accent: "#E8C470",
  cast: [
    { key: "ROSA", name: "Rosa Vega", role: "34 · THE BRIDESMAID", look: "a 34-year-old Latina woman, wavy black hair, green silk pyjamas", voice: "en-US-AvaMultilingualNeural" },
    { key: "DEV", name: "Dev Shah", role: "36 · THE EX", look: "a 36-year-old South Asian man, short beard, grey T-shirt", voice: "en-US-AndrewMultilingualNeural" },
  ],
  beats: [
    { name: "title", mood: "warm", card: { title: "LATE CHECKOUT", sub: "EPISODE ONE", style: "series", seconds: 3 } },
    {
      name: "morning",
      mood: "warm",
      shots: [
        { id: "s01", cast: ["ROSA", "DEV"], still: "Rosa and Dev wake up in bed under a white duvet, both in pyjamas, morning light", motion: "they look at each other and laugh", seconds: 4, line: { speaker: "ROSA", text: "This changes nothing." } },
        { id: "s02", cast: ["DEV"], still: "Dev sits up, grinning", motion: "he raises an eyebrow", seconds: 3, line: { speaker: "DEV", text: "Then why are you smiling?" } },
      ],
    },
  ],
  music: "lazy Sunday soul, Rhodes and brushed drums",
});

const rawPackage = () => ({
  title: "Late Checkout",
  logline: "Two exes book the same hotel room for a wedding weekend.",
  genre: "Romantic comedy",
  tone: "warm, flirty",
  aesthetic: "photoreal 35mm film",
  palette: "cream, gold, deep green",
  lighting: "soft morning window light",
  pacing: "quick reactions, long holds on faces",
  music: "lazy Sunday soul",
  accent: "#E8C470",
  characters: [{ key: "rosa", name: "Rosa Vega", role: "34 · BRIDESMAID", age: "34", face: "warm brown skin, dimples", hair: "wavy black hair", build: "petite", wardrobe: "green silk pyjamas", voice: "en-US-AvaMultilingualNeural" }],
  locations: [{ key: "room", name: "Room 214", description: "a small hotel room with a white duvet", lighting: "morning sun from the window" }],
  scenes: [
    {
      heading: "int. room 214 – morning",
      beat: "Cold open",
      purpose: "The morning after",
      location: "ROOM",
      mood: "warm",
      summary: "Rosa wakes up and realises who's next to her.",
      shots: [{ id: "1A", seconds: 4, cast: ["ROSA"], framing: "Medium", frame: "Rosa under the duvet in pyjamas", action: "she opens one eye and groans", camera: "slow push-in", line: { speaker: "ROSA", text: "Not again." } }],
    },
  ],
});

describe("the Mature (18+) writer rules", () => {
  const base = `STORY\n- ${NEVER_DEFAULT}\nCAST`;

  it("leaves the normal rules exactly as they are", () => {
    expect(matureSystem(base, false)).toBe(base);
  });

  it("swaps the Never list for the mature one and adds the mature rules", () => {
    const m = matureSystem(base, true);
    expect(m).not.toContain(NEVER_DEFAULT);
    expect(m).toContain(NEVER_MATURE);
    expect(m.endsWith(MATURE_VIDEO_ADDON)).toBe(true); // no closing JSON instruction in this base: added at the end
    // With the writers' closing JSON instruction, the rules go just before it, so it stays the last word.
    const withJson = matureSystem(`${base}\n\nReturn ONLY this JSON object:\n{"title": "..."}`, true);
    expect(withJson.indexOf(MATURE_VIDEO_ADDON)).toBeGreaterThan(withJson.indexOf(NEVER_MATURE));
    expect(withJson.indexOf(MATURE_VIDEO_ADDON)).toBeLessThan(withJson.indexOf("Return ONLY this JSON object"));
    expect(withJson.endsWith('{"title": "..."}')).toBe(true);
    // Still never: nudity, sex on screen, minors in romance, non-consent.
    expect(NEVER_MATURE).toMatch(/nudity of any kind/);
    expect(NEVER_MATURE).toMatch(/sex or any sexual act on screen/);
    expect(NEVER_MATURE).toMatch(/under 18/);
    expect(NEVER_MATURE).toMatch(/without clear consent/);
    // The rest of the normal list stays.
    for (const kept of ["torture", "self-harm", "hate symbols or slurs", "how-to detail for weapons"]) expect(NEVER_MATURE).toContain(kept);
    expect(MATURE_VIDEO_ADDON).toMatch(/25 or older/);
    expect(MATURE_VIDEO_ADDON).toMatch(/Suggest, never show/);
  });

  it("refuses a mature video when a writer's prompt lost its safety rules", () => {
    expect(() => matureSystem("STORY\n- anything goes", true)).toThrow(/safety rules are missing/);
  });
});

describe("the writers", () => {
  it("Episode Studio writes with the normal rules, or the mature ones when asked", async () => {
    const { writeEpisodePlan } = await import("@/lib/episode-studio/write");
    answers.push(rawPlan(), rawPlan());
    await writeEpisodePlan({ prompt: "two exes share a hotel room", length: "short", aspect: "9:16", maxShot: 8 });
    await writeEpisodePlan({ prompt: "two exes share a hotel room", length: "short", aspect: "9:16", maxShot: 8, mature: true });
    const [normal, mature] = asked.splice(-2);
    expect(normal.system).toContain(NEVER_DEFAULT);
    expect(normal.system).not.toContain(MATURE_VIDEO_ADDON);
    expect(mature.system).not.toContain(NEVER_DEFAULT);
    expect(mature.system).toContain(NEVER_MATURE);
    expect(mature.system).toContain(MATURE_VIDEO_ADDON);
    expect(mature.system.indexOf(MATURE_VIDEO_ADDON)).toBeLessThan(mature.system.lastIndexOf("Return ONLY this JSON object"));
  });

  it("the Writers Room does the same and marks the package mature", async () => {
    const { writePackage } = await import("@/lib/showrunner/write");
    answers.push(rawPackage(), rawPackage());
    const plain = await writePackage({ prompt: "two exes share a hotel room", kind: "video", length: "short", aspect: "9:16" });
    const adult = await writePackage({ prompt: "two exes share a hotel room", kind: "video", length: "short", aspect: "9:16", mature: true });
    const [normal, mature] = asked.splice(-2);
    expect(normal.system).toContain(NEVER_DEFAULT);
    expect(mature.system).toContain(NEVER_MATURE);
    expect(mature.system).toContain(MATURE_VIDEO_ADDON);
    expect(mature.system.indexOf(MATURE_VIDEO_ADDON)).toBeLessThan(mature.system.lastIndexOf("Return ONLY this JSON object"));
    expect(plain.mature).toBeUndefined();
    expect(adult.mature).toBe(true);
  });
});

describe("pictures and clips of a mature video", () => {
  const plan = normalizePlan(rawPlan(), "short");
  const shot = plan.beats.flatMap((b) => b.shots ?? [])[0];

  it("normal videos keep their prompts unchanged", () => {
    expect(stillPrompt(plan, shot)).not.toContain(MATURE_PICTURE_RULE);
    expect(portraitPrompt(plan, plan.cast[0])).not.toContain(MATURE_PICTURE_RULE);
    expect(negativeFor(shot)).not.toMatch(/nudity/);
    expect(omniPrompt(shot)).not.toMatch(/nudity|fully clothed/);
  });

  it("mature videos keep everyone clothed in every picture and rule out nudity in every clip", () => {
    const m = { ...plan, mature: true };
    expect(stillPrompt(m, shot)).toContain(MATURE_PICTURE_RULE);
    expect(portraitPrompt(m, m.cast[0])).toContain(MATURE_PICTURE_RULE);
    expect(negativeFor(shot, true)).toContain(MATURE_NEGATIVE);
    expect(negativeFor({ ...shot, impacts: [1] }, true)).toMatch(/explosion.*nudity/);
    const omni = omniPrompt(shot, 0, true);
    expect(omni).toContain(MATURE_PICTURE_RULE);
    expect(omni).toContain(`Avoid: ${negativeFor(shot, true)}`);
  });
});

describe("each filmed take of a mature video is checked for nudity", () => {
  it("a take that shows nudity is never kept, not even as the last try; a neighbouring shot stands in", async () => {
    const { shotVerdict, takeDecision } = await import("@/lib/episode-studio/run");
    const { LAST_RESORT_TAKE } = await import("@/lib/episode-studio/plan");
    const last = LAST_RESORT_TAKE; // attempts made before the final try
    expect(shotVerdict("ok", { ok: true, problem: "", nudity: true }).verdict).toBe("unsafe");
    expect(shotVerdict("frozen", { ok: true, problem: "", nudity: true }).verdict).toBe("unsafe"); // frozen or not
    expect(takeDecision("unsafe", 0)).toEqual({ keep: false, done: false }); // filmed again
    expect(takeDecision("unsafe", last)).toEqual({ keep: false, done: true }); // thrown away, shot finished without it
  });

  it("normal takes are judged exactly as before", async () => {
    const { shotVerdict, takeDecision } = await import("@/lib/episode-studio/run");
    const { LAST_RESORT_TAKE } = await import("@/lib/episode-studio/plan");
    const last = LAST_RESORT_TAKE;
    expect(shotVerdict("ok", { ok: true, problem: "" })).toEqual({ verdict: "ok", problem: "" });
    expect(shotVerdict("ok", { ok: false, problem: "face melts" })).toEqual({ verdict: "broken", problem: "face melts" });
    expect(shotVerdict("frozen", null)).toEqual({ verdict: "frozen", problem: "" });
    expect(shotVerdict("ok", null)).toEqual({ verdict: "ok", problem: "" }); // no visual check available
    expect(takeDecision("ok", 0)).toEqual({ keep: true, done: true });
    expect(takeDecision("broken", 0)).toEqual({ keep: false, done: false });
    expect(takeDecision("broken", last)).toEqual({ keep: true, done: true }); // moving footage beats a gap
    expect(takeDecision("frozen", last)).toEqual({ keep: true, done: true });
  });
});

describe("turning on Mature (18+) videos needs the member's 18+ confirmation", () => {
  const off = { matureVideo: false };
  const now = "2026-12-14T10:00:00.000Z";

  it("refuses without the confirmation", () => {
    expect(applyMatureVideoConsent({ matureVideo: true }, off, now)).toMatch(/18 or older/);
  });

  it("records when the member confirmed; the page can't set that date itself", () => {
    const p: Parameters<typeof applyMatureVideoConsent>[0] = { matureVideo: true, matureVideoAdult: true, matureVideoAdultAt: "1990-01-01T00:00:00.000Z" };
    expect(applyMatureVideoConsent(p, off, now)).toBeNull();
    expect(p).toEqual({ matureVideo: true, matureVideoAdultAt: now });
    const forged: Parameters<typeof applyMatureVideoConsent>[0] = { matureVideo: true, matureVideoAdultAt: "2020-01-01T00:00:00.000Z" };
    expect(applyMatureVideoConsent(forged, off, now)).toMatch(/18 or older/);
  });

  it("a confirmation from before is enough to turn it back on, and turning it off always works", () => {
    const before = { matureVideo: false, matureVideoAdultAt: "2026-12-01T00:00:00.000Z" };
    const p: Parameters<typeof applyMatureVideoConsent>[0] = { matureVideo: true };
    expect(applyMatureVideoConsent(p, before, now)).toBeNull();
    expect(p.matureVideoAdultAt).toBeUndefined(); // the first date is kept
    expect(applyMatureVideoConsent({ matureVideo: false }, { matureVideo: true }, now)).toBeNull();
  });

  it("saving other settings while it's on needs nothing new", () => {
    expect(applyMatureVideoConsent({ matureVideo: true }, { matureVideo: true, matureVideoAdultAt: now }, now)).toBeNull();
  });
});

describe("making and posting a mature video", () => {
  const ctx = () => ({ params: Promise.resolve({}) });
  const req = (url: string, key: string, body?: unknown) =>
    new Request(`http://app.test${url}`, { method: body ? "POST" : "GET", headers: { Authorization: `Bearer ${key}`, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });

  it("only a member with the setting on can write or film one, and an API key can't turn the setting on", async () => {
    const { createUser } = await import("@/lib/auth");
    const { asUser } = await import("@/lib/db");
    const { createKey } = await import("@/lib/api-keys");
    const { saveSettings } = await import("@/lib/repo");
    const { savePackage } = await import("@/lib/showrunner/write");
    const { normalizePackage } = await import("@/lib/showrunner/doc");
    const owner = await createUser({ email: "mature@example.com", password: "Correct-horse-battery-9", setupCode: "test-setup-code" });
    const { key } = await asUser(owner.id, () => createKey(owner.id, "tests"));
    const settings = await import("@/app/api/settings/route");
    const showrunner = await import("@/app/api/showrunner/route");
    const episodes = await import("@/app/api/episodes/route");

    // The 18+ setting is changed only while signed in, never with an API key.
    const put = new Request("http://app.test/api/settings", { method: "PUT", headers: { Authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify({ matureVideo: true, matureVideoAdult: true }) });
    expect((await settings.PUT(put, ctx())).status).toBe(403);

    // Setting off: refused, nothing written or charged.
    const before = asked.length;
    let r = await showrunner.POST(req("/api/showrunner", key, { action: "write", prompt: "two exes share a hotel room", mature: true }), ctx());
    expect(r.status).toBe(403);
    expect((await r.json()).error).toMatch(/Turn on Mature \(18\+\) videos/);
    expect(asked.length).toBe(before);
    r = await episodes.POST(req("/api/episodes", key, { action: "create", prompt: "Two exes book the same hotel room for a wedding.", mature: true }), ctx());
    expect(r.status).toBe(403);
    const pkg = await asUser(owner.id, () => savePackage({ ...normalizePackage(rawPackage(), { id: "pkg_m", kind: "video", length: "short", aspect: "9:16", prompt: "x", createdAt: "2026-12-14T00:00:00.000Z" }), mature: true }));
    r = await episodes.POST(req("/api/episodes", key, { action: "create", showrunnerId: pkg.id }), ctx());
    expect(r.status).toBe(403);
    expect((await r.json()).error).toMatch(/written as a Mature \(18\+\) video/);

    // Setting on: the Writers Room writes with the mature rules and marks the package.
    await asUser(owner.id, () => saveSettings({ matureVideo: true, matureVideoAdultAt: "2026-12-14T00:00:00.000Z" }));
    answers.push(rawPackage());
    r = await showrunner.POST(req("/api/showrunner", key, { action: "write", prompt: "two exes share a hotel room", mature: true }), ctx());
    expect(r.status).toBe(200);
    const written = (await r.json()) as { package: { mature?: boolean }; summary: { mature: boolean } };
    expect(written.package.mature).toBe(true);
    expect(written.summary.mature).toBe(true);
    expect(asked.at(-1)!.system).toContain(MATURE_VIDEO_ADDON);
    // Episode Studio gets past the 18+ check (this test server has no cameras, so it stops at the next check).
    r = await episodes.POST(req("/api/episodes", key, { action: "create", prompt: "Two exes book the same hotel room for a wedding.", mature: true }), ctx());
    expect((await r.json()).error).toMatch(/Episode Studio needs/);
  }, 120_000);

  it("a post carrying a mature video is never posted automatically, but Post now works", async () => {
    const { createUser } = await import("@/lib/auth");
    const { asUser, db } = await import("@/lib/db");
    const { getSettings, savePost } = await import("@/lib/repo");
    const { autoPublish, MATURE_VIDEO_WAIT, publishOne } = await import("@/lib/publisher");
    const { hasMatureMedia } = await import("@/lib/media");
    const member = await createUser({ email: "mature-poster@example.com", password: "Correct-horse-battery-9", setupCode: "test-setup-code" });
    const t = new Date().toISOString();
    const mk = (id: string, o: Partial<Post> = {}): Post => ({
      id, platform: "facebook", pillar: "ai_leverage", format: "short", hook: "Room 214", body: "Late checkout.", parts: [], hashtags: [],
      status: "draft", moneyScore: 0, revenue: { low: 0, high: 0, basis: "" }, scoreNotes: [], safetyFlags: [], attempts: 0, createdAt: t, updatedAt: t, ...o,
    });
    await asUser(member.id, async () => {
      await db().upsert("media", { id: "med_mature", name: "Late Checkout - Room 214.mp4", type: "video/mp4", size: 1, kind: "video", storagePath: `${member.id}/med_mature.mp4`, store: "local", createdAt: t, mature: true });
      await db().upsert("media", { id: "med_plain", name: "plain.mp4", type: "video/mp4", size: 1, kind: "video", storagePath: `${member.id}/med_plain.mp4`, store: "local", createdAt: t });
      expect(await hasMatureMedia(["med_plain", "med_mature"])).toBe(true);
      expect(await hasMatureMedia(["med_plain"])).toBe(false);

      const p = mk("p_mature", { mediaIds: ["med_plain", "med_mature"] });
      await savePost(p);
      const auto = await autoPublish(p);
      expect(auto.outcome).toBe("waiting");
      expect(auto.message).toBe(MATURE_VIDEO_WAIT);
      const saved = await db().get<Post>("posts", "p_mature");
      expect(saved?.matureMedia).toBe(true); // shown with the 18+ badge
      expect(saved?.status).toBe("scheduled"); // waits in the queue for Post now

      // Post now (a person pressed it): goes ahead. Nothing is connected here, so it's handed over ready to copy.
      const now = await publishOne(saved!, await getSettings(), true);
      expect(now.outcome).not.toBe("waiting");
      expect(now.message).not.toBe(MATURE_VIDEO_WAIT);

      // A post with only ordinary media isn't held.
      const q = mk("p_plain", { mediaIds: ["med_plain"] });
      await savePost(q);
      expect((await autoPublish(q)).message).not.toBe(MATURE_VIDEO_WAIT);
    });
  });
});
