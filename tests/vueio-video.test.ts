import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "ghost-post-vueio-video-"));
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || "0".repeat(64);
for (const k of ["SUPABASE_URL", "DATABASE_URL", "AZURE_APIM_URL", "AZURE_AI_IDENTITY", "AZURE_AI_KLING_DEPLOYMENT", "VIDEO_ENGINE_URL", "VIDEO_ENGINE_GPU_URL", "GEMINI_API_KEY", "REPLICATE_API_TOKEN"]) delete process.env[k];
vi.mock("@/lib/utils", async (orig) => ({ ...(await orig<typeof import("@/lib/utils")>()), sleep: () => Promise.resolve() }));

const FOUNDRY = "https://vueio-video-test.services.ai.azure.com";
const ROUTE = `${FOUNDRY}/providers/falai/v1/kling/v3/pro`;
const MP4 = Buffer.from("000000186674797069736f6d", "hex");
const USER = "usr_vueio_video";

let png = "";
beforeEach(async () => {
  process.env.AZURE_AI_ENDPOINT = `${FOUNDRY}/`;
  process.env.AZURE_AI_KEY = "k".repeat(84);
  vi.unstubAllGlobals();
  (await import("@/lib/azure-kling")).resetKling();
  png ||= (await sharp({ create: { width: 64, height: 48, channels: 3, background: "#c84" } }).png().toBuffer()).toString("base64");
});

/** Answers Vueio's picture maker and camera the way Azure AI Foundry does, and records every call. */
function foundry(o: { requestId?: string } = {}) {
  const id = o.requestId ?? "kl-1";
  const calls: { method: string; url: string; body: Record<string, unknown> }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (u: string, init?: RequestInit) => {
    const url = String(u);
    calls.push({ method: init?.method ?? "GET", url, body: init?.body ? JSON.parse(String(init.body)) : {} });
    if (url === `${ROUTE}/image-to-video`) return Response.json({ request_id: id });
    if (url === `${ROUTE}/requests/${id}/status`) return Response.json({ status: "COMPLETED" });
    if (url === `${ROUTE}/requests/${id}`) return Response.json({ video: { url: "https://files.example/clip.mp4" } });
    if (url === "https://files.example/clip.mp4") return new Response(new Uint8Array(MP4));
    if (url.startsWith(FOUNDRY)) return Response.json({ data: [{ b64_json: png }] }); // the opening frame
    return new Response("{}", { status: 404 });
  }));
  return calls;
}

describe("Vueio Video", () => {
  it("charges per second, more with sound, plus the opening frame when Vueio paints it", async () => {
    const { vueioVideoCredits, videoSeconds } = await import("@/lib/vueio-video");
    const { CREDIT_COST } = await import("@/lib/plans");
    expect(vueioVideoCredits({ seconds: 5, sound: true })).toBe(5 * CREDIT_COST.klingSoundSecond + CREDIT_COST.aiImage);
    expect(vueioVideoCredits({ seconds: 5, sound: false, startMediaId: "med_1" })).toBe(5 * CREDIT_COST.klingSecond);
    expect([videoSeconds(1), videoSeconds(7.6), videoSeconds(99), videoSeconds(Number.NaN)]).toEqual([3, 8, 15, 5]);
    // 2¢ a credit at cost; Azure's list price is $0.1232 a second silent and $0.1848 with sound.
    expect(CREDIT_COST.klingSecond * 0.02).toBeGreaterThanOrEqual(0.1232 * 1.4);
    expect(CREDIT_COST.klingSoundSecond * 0.02).toBeGreaterThanOrEqual(0.1848 * 1.4);
  });

  it("crops the starting picture to the clip's shape", async () => {
    const { frameTo } = await import("@/lib/vueio-video");
    const bytes = Buffer.from(png, "base64");
    for (const [aspect, w, h] of [["16:9", 1920, 1080], ["9:16", 1080, 1920], ["1:1", 1440, 1440]] as const) {
      const f = await frameTo(bytes, aspect);
      expect(f.mimeType).toBe("image/jpeg");
      expect(await sharp(Buffer.from(f.base64, "base64")).metadata()).toMatchObject({ width: w, height: h, format: "jpeg" });
    }
  });

  it("paints the opening frame, films the clip with sound and saves it to the Media Library", async () => {
    const calls = foundry();
    const { asUser } = await import("@/lib/db");
    const { kvGet } = await import("@/lib/repo");
    const { makeVueioVideo, recentVueioVideos, VIDEO_PREFIX } = await import("@/lib/vueio-video");
    const steps: string[] = [];
    await asUser(USER, async () => {
      const item = await makeVueioVideo(USER, { prompt: "A baker pulls fresh bread from the oven and says \"Morning!\"", aspect: "9:16", seconds: 6, sound: true, avoid: "people in the background" }, (m) => steps.push(m), "job_a");
      expect(item).toMatchObject({ kind: "video", type: "video/mp4", size: MP4.length });
      expect(item.name.startsWith(`${VIDEO_PREFIX}a-baker-pulls-fresh-bread`)).toBe(true);
      expect(await kvGet("vueio-video:job_a")).toBeNull(); // nothing left to collect after a restart
      const list = await recentVueioVideos(USER);
      expect(list[0]).toMatchObject({ id: item.id });
      expect(list[0].url).toContain(item.id);
    });
    const start = calls.find((c) => c.url === `${ROUTE}/image-to-video`)!;
    expect(start.method).toBe("POST");
    expect(start.body).toMatchObject({ model: "kling-v3-pro", duration: "6", generate_audio: true });
    expect(String(start.body.prompt)).not.toContain("No speech.");
    expect(String(start.body.negative_prompt)).toContain("people in the background");
    const frame = Buffer.from(String(start.body.start_image_url).replace(/^data:image\/jpeg;base64,/, ""), "base64");
    expect(await sharp(frame).metadata()).toMatchObject({ width: 1080, height: 1920 });
    expect(calls.findIndex((c) => c.url.startsWith(FOUNDRY) && !c.url.startsWith(ROUTE))).toBeLessThan(calls.indexOf(start)); // painted first
    expect(steps.some((s) => /Painting the opening frame/.test(s))).toBe(true);
  });

  it("keeps reference slots to real pictures, known roles, short notes and six slots, and numbers them in the brief", async () => {
    const { cleanVideoRefs, refBrief, VIDEO_REFS } = await import("@/lib/vueio-video");
    expect(VIDEO_REFS.max).toBe(6);
    const raw = [
      { mediaId: "med_a", role: "character", note: "  Mama   Lou " },
      { mediaId: "med_a", role: "place" }, // the same picture twice is kept once
      { mediaId: "", role: "look" },
      { mediaId: "med_b", role: "villain" }, // unknown role: a character
      { mediaId: "med_c", role: "place", note: "x".repeat(200) },
      ...["d", "e", "f", "g", "h"].map((x) => ({ mediaId: `med_${x}`, role: "look" })),
    ];
    const refs = cleanVideoRefs(raw);
    expect(refs).toHaveLength(6);
    expect(refs[0]).toEqual({ mediaId: "med_a", role: "character", note: "Mama Lou" });
    expect(refs[1]).toEqual({ mediaId: "med_b", role: "character" });
    expect(refs[2].note).toHaveLength(80);
    expect(cleanVideoRefs("nope")).toEqual([]);
    const brief = refBrief(refs.slice(0, 4));
    expect(brief).toContain("Reference picture 1 is Mama Lou: keep exactly the same face");
    expect(brief).toContain("Reference picture 2 is Character 2");
    expect(brief).toContain("Reference picture 3 is the setting");
    expect(brief).toContain("Reference picture 4 is the look");
    expect(refBrief([])).toBe("");
  });

  it("paints the opening frame from several reference pictures, then films it", async () => {
    const calls = foundry({ requestId: "kl-refs" });
    const { asUser } = await import("@/lib/db");
    const { storeFile } = await import("@/lib/media");
    const { makeVueioVideo } = await import("@/lib/vueio-video");
    const steps: string[] = [];
    await asUser(USER, async () => {
      const bytes = Buffer.from(png, "base64");
      const lou = await storeFile(USER, { name: "lou.png", type: "image/png", bytes });
      const porch = await storeFile(USER, { name: "porch.png", type: "image/png", bytes });
      await makeVueioVideo(USER, { prompt: "Mama Lou laughs on her front porch as the wind chimes move", aspect: "16:9", seconds: 5, sound: false, refs: [{ mediaId: lou.id, role: "character", note: "Mama Lou" }, { mediaId: porch.id, role: "place" }] }, (m) => steps.push(m), "job_refs");
    });
    const paint = calls.find((c) => c.url.startsWith(FOUNDRY) && !c.url.startsWith(ROUTE))!;
    expect(JSON.stringify(paint.body)).toContain("Reference picture 1 is Mama Lou");
    expect(JSON.stringify(paint.body)).toContain("Reference picture 2 is the setting");
    expect(calls.some((c) => c.url === `${ROUTE}/image-to-video`)).toBe(true);
    expect(steps).toContain("Painting the opening frame from your 2 reference pictures…");
  });

  it("collects a clip that was already filming before a restart, without starting (and paying for) another", async () => {
    const calls = foundry({ requestId: "kl-resume" });
    const { asUser } = await import("@/lib/db");
    const { kvGet, kvSet } = await import("@/lib/repo");
    const { makeVueioVideo } = await import("@/lib/vueio-video");
    await asUser(USER, async () => {
      await kvSet("vueio-video:job_b", { requestId: "kl-resume" });
      const item = await makeVueioVideo(USER, { prompt: "Waves roll onto an empty beach at sunrise.", aspect: "16:9", seconds: 5, sound: false }, () => {}, "job_b");
      expect(item.kind).toBe("video");
      expect(await kvGet("vueio-video:job_b")).toBeNull();
    });
    expect(calls.some((c) => c.method === "POST")).toBe(false); // no new clip, no new picture
    expect(calls.map((c) => c.url)).toContain(`${ROUTE}/requests/kl-resume`);
  });

  it("keeps the request id while filming, so an interrupted job can pick the clip up", async () => {
    foundry({ requestId: "kl-keep" });
    const { asUser } = await import("@/lib/db");
    const { kvGet } = await import("@/lib/repo");
    const { klingClip } = await import("@/lib/azure-kling");
    const seen: string[] = [];
    await asUser(USER, async () => {
      const { kvSet } = await import("@/lib/repo");
      await klingClip({ prompt: "x", start: { mimeType: "image/jpeg", base64: png }, seconds: 5, onRequest: async (id) => { seen.push(id); await kvSet("vueio-video:job_c", { requestId: id }); } });
      expect(await kvGet("vueio-video:job_c")).toEqual({ requestId: "kl-keep" });
    });
    expect(seen).toEqual(["kl-keep"]);
  });

  it("tells members what went wrong in Vueio's words, never the provider's", async () => {
    const { klingClip } = await import("@/lib/azure-kling");
    const start = { mimeType: "image/jpeg", base64: png };
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      for (const answer of [() => new Response("upstream exploded", { status: 500 }), () => Response.json({ detail: "content policy violation" }, { status: 422 })]) {
        vi.stubGlobal("fetch", vi.fn(async () => answer()));
        const err = await klingClip({ prompt: "x", start, seconds: 5 }).catch((e: Error) => e);
        expect(err).toBeInstanceOf(Error);
        expect((err as Error).message).toMatch(/Vueio/);
        expect((err as Error).message).not.toMatch(/Kling|fal|Azure|Foundry|upstream/i);
      }
    } finally {
      warn.mockRestore();
    }
  });

  it("turns a video from the Media Library into a draft post that goes through the normal approval", async () => {
    const { videoToPost } = await import("@/lib/vueio-video");
    const { DEFAULT_SETTINGS } = await import("@/lib/defaults");
    const post = videoToPost({ id: "med_v1", name: "vueio-video-a-baker-pulls-fresh-bread-m1abc.mp4" }, {}, DEFAULT_SETTINGS);
    expect(post).toMatchObject({ platform: "tiktok", status: "draft", mediaIds: ["med_v1"], hook: "a baker pulls fresh bread" });
    const ig = videoToPost({ id: "med_v2", name: "clip.mp4" }, { platform: "instagram", caption: "Fresh out of the oven\n#bakery" }, DEFAULT_SETTINGS);
    expect(ig).toMatchObject({ platform: "instagram", status: "draft", hook: "Fresh out of the oven", mediaIds: ["med_v2"] });
    expect(videoToPost({ id: "m", name: "x.mp4" }, { platform: "webhook" }, DEFAULT_SETTINGS).platform).toBe("tiktok");
    // A Mature (18+) video's draft carries the mark from the start: badged 18+ and never posted automatically.
    expect(videoToPost({ id: "med_v3", name: "late-checkout.mp4", mature: true }, {}, DEFAULT_SETTINGS).matureMedia).toBe(true);
    expect(post.matureMedia).toBeUndefined();
  });
});
