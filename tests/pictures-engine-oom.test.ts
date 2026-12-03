import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "ghost-post-oom-pics-"));
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || "0".repeat(64);
for (const k of ["SUPABASE_URL", "DATABASE_URL", "VIDEO_ENGINE_URL", "VIDEO_ENGINE_TOKEN", "VIDEO_ENGINE_GPU_URL", "VIDEO_ENGINE_GPU_TOKEN", "REPLICATE_API_TOKEN", "GEMINI_API_KEY", "VM_WAKE", "VM_WAKE_GPU"]) delete process.env[k];
vi.mock("@/lib/utils", async (orig) => ({ ...(await orig<typeof import("@/lib/utils")>()), sleep: () => Promise.resolve() }));

const AZURE_PNG = Buffer.from("89504e470d0a1a0a" + "aa".repeat(32), "hex");
const ENGINE = "https://gpu.example.sslip.io";
const AZURE = "https://ghostpost-test.services.ai.azure.com";
const OOM = "OutOfMemoryError: CUDA out of memory. Tried to allocate 1.27 GiB. GPU 0 has a total capacity of 14.57 GiB";

describe("a GPU too small for the picture model", () => {
  it("falls back to Azure when the engine runs out of memory, and leaves the engine out of pictures for a day", async () => {
    process.env.VIDEO_ENGINE_URL = ENGINE;
    process.env.VIDEO_ENGINE_TOKEN = "engine-token-123456";
    process.env.AZURE_AI_ENDPOINT = AZURE;
    process.env.AZURE_AI_KEY = "k".repeat(84);
    process.env.AZURE_AI_FLUX2 = "off";
    let engineJobs = 0;
    let azure = 0;
    vi.stubGlobal("fetch", vi.fn(async (u: string, init?: RequestInit) => {
      const url = String(u);
      if (url === `${ENGINE}/health`) return Response.json({ ok: true });
      if (url === `${ENGINE}/v1/info`) return Response.json({ profile: "full", capabilities: ["pictures", "edit-pictures", "clips"], device: "Tesla T4", vram_gb: 14.6, ready: true });
      if (url === `${ENGINE}/v1/images` && init?.method === "POST") {
        engineJobs++;
        return Response.json({ id: `j${engineJobs}`, status: "queued" });
      }
      if (url.startsWith(`${ENGINE}/v1/images/j`)) return Response.json({ status: "failed", error: OOM });
      if (url.startsWith(AZURE)) {
        azure++;
        return Response.json({ data: [{ b64_json: AZURE_PNG.toString("base64") }] });
      }
      return new Response("{}", { status: 404 });
    }));
    const { makeImage, isOutOfMemory } = await import("@/lib/pictures");
    const first = await makeImage({ prompt: "A brass band under an overpass", aspect: "16:9" });
    expect(first.bytes.equals(AZURE_PNG)).toBe(true);
    expect(engineJobs).toBe(1);
    // The next picture, and an edit with a reference (Smart Shot's other camera angles), go straight to the backup.
    await makeImage({ prompt: "The same moment from the other side", refs: [{ mimeType: "image/png", base64: AZURE_PNG.toString("base64") }], aspect: "16:9" });
    expect(engineJobs).toBe(1);
    expect(azure).toBe(2);
    expect(isOutOfMemory(new Error(OOM))).toBe(true);
    expect(isOutOfMemory(new Error("The engine took too long on this picture."))).toBe(false);
    vi.unstubAllGlobals();
  });

  it("still uses the engine when nothing else can make the picture", async () => {
    vi.resetModules();
    for (const k of ["AZURE_AI_ENDPOINT", "AZURE_AI_KEY", "AZURE_AI_FLUX2"]) delete process.env[k];
    process.env.VIDEO_ENGINE_URL = ENGINE;
    process.env.VIDEO_ENGINE_TOKEN = "engine-token-123456";
    let engineJobs = 0;
    vi.stubGlobal("fetch", vi.fn(async (u: string, init?: RequestInit) => {
      const url = String(u);
      if (url === `${ENGINE}/v1/info`) return Response.json({ profile: "full", capabilities: ["pictures"], ready: true });
      if (url === `${ENGINE}/v1/images` && init?.method === "POST") {
        engineJobs++;
        return Response.json({ id: "j9", status: "queued" });
      }
      if (url === `${ENGINE}/v1/images/j9`) return Response.json({ status: "failed", error: OOM });
      return new Response("{}", { status: 404 });
    }));
    const { makeImage } = await import("@/lib/pictures");
    await expect(makeImage({ prompt: "x", aspect: "1:1" })).rejects.toThrow(/out of memory/);
    expect(engineJobs).toBe(1); // no backup: the engine is still tried (and the error is the engine's own)
    vi.unstubAllGlobals();
  });
});
