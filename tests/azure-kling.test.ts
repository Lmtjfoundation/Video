import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "ghost-post-kling-"));
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || "0".repeat(64);
for (const k of ["SUPABASE_URL", "DATABASE_URL", "AZURE_APIM_URL", "AZURE_AI_IDENTITY", "AZURE_AI_KLING_DEPLOYMENT", "VIDEO_ENGINE_URL", "VIDEO_ENGINE_GPU_URL"]) delete process.env[k];
vi.mock("@/lib/utils", async (orig) => ({ ...(await orig<typeof import("@/lib/utils")>()), sleep: () => Promise.resolve() }));

const FOUNDRY = "https://vueio-test.services.ai.azure.com";
const ROUTE = `${FOUNDRY}/providers/falai/v1/kling/v3/pro`;
const START = { mimeType: "image/jpeg", base64: Buffer.from("start-frame").toString("base64") };
const MP4 = Buffer.from("0000001866747970", "hex");

beforeEach(async () => {
  process.env.AZURE_AI_ENDPOINT = "https://vueio-test.cognitiveservices.azure.com/";
  process.env.AZURE_AI_KEY = "k".repeat(84);
  vi.unstubAllGlobals();
  (await import("@/lib/azure-kling")).resetKling();
});

describe("Kling V3 Pro on Azure AI Foundry", () => {
  it("finds Kling's route from any form of the Foundry endpoint, but not through API Management", async () => {
    const { klingBase } = await import("@/lib/azure-kling");
    expect(klingBase("https://vueio-test.cognitiveservices.azure.com/")).toBe(ROUTE);
    expect(klingBase("https://vueio-test.openai.azure.com")).toBe(ROUTE);
    expect(klingBase("https://vueio-test.services.ai.azure.com/api/projects/p")).toBe(ROUTE);
    expect(klingBase("https://ghostpost-apim.azure-api.net/ai")).toBeNull();
    expect(klingBase("not a url")).toBeNull();
  });

  it("asks for a silent clip of 3–15 whole seconds that starts on the picture", async () => {
    const { klingRequest } = await import("@/lib/azure-kling");
    const body = klingRequest("kling-v3-pro", { prompt: "She smiles.", start: START, seconds: 6.4 });
    expect(body).toMatchObject({ model: "kling-v3-pro", prompt: "She smiles.", duration: "6", generate_audio: false, start_image_url: `data:image/jpeg;base64,${START.base64}` });
    expect(body).not.toHaveProperty("end_image_url");
    expect(klingRequest("k", { prompt: "x", start: START, seconds: 1 }).duration).toBe("3");
    expect(klingRequest("k", { prompt: "x", start: START, seconds: 40, audio: true })).toMatchObject({ duration: "15", generate_audio: true });
  });

  it("starts the clip, waits for it and downloads the video", async () => {
    const calls: string[] = [];
    let polls = 0;
    vi.stubGlobal("fetch", vi.fn(async (u: string, init?: RequestInit) => {
      const url = String(u);
      calls.push(`${init?.method ?? "GET"} ${url}`);
      if (url === `${ROUTE}/image-to-video`) {
        expect((init?.headers as Record<string, string>)["api-key"]).toBe("k".repeat(84));
        expect(JSON.parse(String(init?.body))).toMatchObject({ model: "kling-v3-pro", duration: "5", generate_audio: false });
        return Response.json({ request_id: "req-1" });
      }
      if (url === `${ROUTE}/requests/req-1/status`) return Response.json({ status: ++polls < 2 ? "IN_PROGRESS" : "COMPLETED" });
      if (url === `${ROUTE}/requests/req-1`) return Response.json({ video: { url: "https://files.example/clip.mp4" } });
      if (url === "https://files.example/clip.mp4") return new Response(MP4);
      return new Response("{}", { status: 404 });
    }));
    const { klingClip, klingReady } = await import("@/lib/azure-kling");
    expect(await klingReady()).toBe(true);
    const mp4 = await klingClip({ prompt: "He waves the tickets.", start: START, seconds: 5 });
    expect(mp4.equals(MP4)).toBe(true);
    expect(polls).toBe(2);
    expect(calls[0]).toBe(`POST ${ROUTE}/image-to-video`);
  });

  it("leaves Kling out for a while when it isn't deployed, instead of failing every clip", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ detail: "unknown_model: kling-v3-pro" }, { status: 400 })));
    const { klingClip, klingReady } = await import("@/lib/azure-kling");
    await expect(klingClip({ prompt: "x", start: START, seconds: 5 })).rejects.toMatchObject({ kind: "config" });
    expect(await klingReady()).toBe(false);
  });

  it("is off when the deployment is set to off, or when only API Management is connected", async () => {
    const { klingReady } = await import("@/lib/azure-kling");
    process.env.AZURE_AI_KLING_DEPLOYMENT = "off";
    expect(await klingReady()).toBe(false);
    delete process.env.AZURE_AI_KLING_DEPLOYMENT;
    delete process.env.AZURE_AI_ENDPOINT;
    expect(await klingReady()).toBe(false);
  });

  it("video tools use Kling when it's ready and Vueio's engine when Kling fails, but never resend a declined shot", async () => {
    const { filmClip } = await import("@/lib/azure-kling");
    const { MediaGenError } = await import("@/lib/gemini-media");
    const req = { prompt: "A slow push in.", start: { bytes: Buffer.from("png"), mime: "image/png" }, aspect: "9:16", seconds: 5 };
    const own = vi.fn(async () => Buffer.from("own"));
    const kling = vi.fn(async () => Buffer.from("kling"));
    expect(String(await filmClip(req, { kling, own, ready: async () => true }))).toBe("kling");
    expect(kling).toHaveBeenCalledWith(expect.objectContaining({ prompt: req.prompt, seconds: 5, audio: false, start: { mimeType: "image/png", base64: Buffer.from("png").toString("base64") } }));
    expect(own).not.toHaveBeenCalled();
    expect(String(await filmClip(req, { kling: async () => { throw new MediaGenError("Kling took too long on this clip."); }, own, ready: async () => true }))).toBe("own");
    expect(String(await filmClip(req, { kling, own, ready: async () => false }))).toBe("own");
    await expect(filmClip(req, { kling: async () => { throw new MediaGenError("declined", "blocked"); }, own, ready: async () => true })).rejects.toMatchObject({ kind: "blocked" });
  });
});

describe("Kling in Movie Studio", () => {
  it("is an animation engine priced per second at least at Veo's margin", async () => {
    const { ANIMATION_ENGINES } = await import("@/lib/types");
    const { CREDIT_COST } = await import("@/lib/plans");
    const { animationSecondCredits } = await import("@/lib/video-spec");
    expect(ANIMATION_ENGINES).toContain("kling");
    expect(animationSecondCredits("kling")).toBe(CREDIT_COST.klingSecond);
    // 2¢ a credit at cost; Azure's list price without sound is $0.1232 a second, Veo 3.1 Fast's is $0.10.
    expect((CREDIT_COST.klingSecond * 0.02) / 0.1232).toBeGreaterThanOrEqual((CREDIT_COST.veoSecond * 0.02) / 0.1);
  });
});
