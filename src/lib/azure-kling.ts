import "server-only";
import { pick } from "./integrations";
import { foundryAuth } from "./azure-identity";
import { MediaGenError, type RefImage } from "./gemini-media";
import { ownClip, type OwnClipRequest } from "./own-video";
import { sleep } from "./utils";

/**
 * Kling V3 Pro on Microsoft Foundry: cinematic image-to-video with natural motion and, optionally, native sound and
 * speech. Served by fal through the owner's Foundry resource (Azure AI Services account), billed to that Azure
 * subscription. Set up once in Azure: register the subscription's "Fal.EnableDeploy" preview feature
 * (Microsoft.CognitiveServices), then deploy Fal-Kling-V3-Pro (format fal.ai, DataZoneStandard) as "kling-v3-pro".
 * fal runs outside Microsoft's facilities: pictures and prompts sent here go to fal.
 */
export const KLING_ROUTE = "/providers/falai/v1/kling/v3/pro";
/** The deployment's name (Admin → Integrations, or AZURE_AI_KLING_DEPLOYMENT); "off" switches Kling off. */
export const klingDeployment = async () => (await pick("azureKlingDeployment", "AZURE_AI_KLING_DEPLOYMENT")).trim() || "kling-v3-pro";

/** Kling's route on the Foundry resource behind `endpoint`, whatever form was pasted (…cognitiveservices.azure.com, …openai.azure.com, …services.ai.azure.com). */
export function klingBase(endpoint: string): string | null {
  let host: string;
  try {
    host = new URL(endpoint.trim()).host;
  } catch {
    return null;
  }
  if (!/\.(cognitiveservices|openai|services\.ai)\.azure\.com$/i.test(host)) return null; // an API Management gateway has no fal route
  return `https://${host.split(".")[0]}.services.ai.azure.com${KLING_ROUTE}`;
}

/** Durations Kling makes: whole seconds from 3 to 15. */
export const klingSeconds = (s: number) => Math.min(15, Math.max(3, Math.round(s)));

/** The request body for one image-to-video clip. Pure, so tests pin it down. */
export function klingRequest(deployment: string, o: { prompt: string; start: RefImage; seconds: number; audio?: boolean; negative?: string; end?: RefImage }) {
  return {
    model: deployment,
    prompt: o.prompt.slice(0, 2500),
    start_image_url: `data:${o.start.mimeType};base64,${o.start.base64}`,
    ...(o.end ? { end_image_url: `data:${o.end.mimeType};base64,${o.end.base64}` } : {}),
    duration: String(klingSeconds(o.seconds)),
    generate_audio: !!o.audio,
    negative_prompt: o.negative || "blur, distort, low quality, text, subtitles, watermark, deformed face, extra fingers",
  };
}

// After Foundry says Kling isn't there (not deployed, no access), it's left out for a while instead of failing every clip.
let missing: { at: number; why: string } | null = null;
const REST_MS = 30 * 60_000;

async function setup(): Promise<{ base: string; headers: Record<string, string>; deployment: string } | null> {
  const deployment = await klingDeployment();
  if (deployment.toLowerCase() === "off") return null;
  const auth = await foundryAuth();
  if (!auth || auth.via === "apim") return null;
  const base = klingBase(auth.base);
  return base ? { base, headers: auth.headers, deployment } : null;
}

/** Whether Kling can be used: the Foundry resource is connected and Kling hasn't just been found missing. */
export async function klingReady(): Promise<boolean> {
  if (missing && Date.now() - missing.at < REST_MS) return false;
  return !!(await setup());
}
/** Tests only. */
export function resetKling() {
  missing = null;
}

/** Pictures go as data URIs; a big PNG is sent as a JPEG to keep the request small. */
async function compact(img: RefImage): Promise<RefImage> {
  if (img.mimeType !== "image/png" || img.base64.length < 1_500_000) return img;
  const sharp = (await import("sharp")).default;
  const jpg = await sharp(Buffer.from(img.base64, "base64")).jpeg({ quality: 92 }).toBuffer();
  return { mimeType: "image/jpeg", base64: jpg.toString("base64") };
}

/**
 * One clip of `seconds` (3–15) that starts on `start`, as an MP4. `audio` adds Kling's own sound (and any speech the
 * prompt asks for); without it the clip is silent and cheaper, for videos with their own voiceover and music.
 * `onRequest` hears the request id as soon as Kling accepts the clip; passing it back as `requestId` (after a server
 * restart) waits for that clip instead of paying for a new one. Messages name Vueio, never the model: members see them.
 */
export async function klingClip(o: { prompt: string; start: RefImage; seconds: number; audio?: boolean; negative?: string; end?: RefImage; timeoutMs?: number; requestId?: string; onRequest?: (id: string) => unknown }): Promise<Buffer> {
  const s = await setup();
  if (!s) throw new MediaGenError("Vueio Video isn't switched on yet. The admin finishes setting it up in Admin → App settings → Integrations.", "config");
  const deadline = Date.now() + (o.timeoutMs ?? 20 * 60_000);
  const headers = { ...s.headers, "Content-Type": "application/json" };
  let id = o.requestId ?? "";
  const body = id ? "" : JSON.stringify(klingRequest(s.deployment, { ...o, start: await compact(o.start), end: o.end ? await compact(o.end) : undefined }));
  for (let tries = 0; !id; tries++) {
    const res = await fetch(`${s.base}/image-to-video`, { method: "POST", headers, body, signal: AbortSignal.timeout(120_000) }).catch((e: Error) => ({ ok: false, status: 0, text: async () => e.message }) as Response);
    const text = await res.text();
    if (res.ok) {
      id = String((JSON.parse(text) as { request_id?: string }).request_id ?? "");
      if (!id) throw new MediaGenError("Vueio couldn't start filming this clip. Please try again.");
      await o.onRequest?.(id);
      break;
    }
    const detail = text.replace(/\s+/g, " ").slice(0, 200);
    if (res.status === 404 || /unknown_model|DeploymentNotFound|not supported|does not have access/i.test(text)) {
      missing = { at: Date.now(), why: detail };
      console.warn(`[kling] not deployed on the Foundry resource: ${detail}`);
      throw new MediaGenError("Vueio Video isn't switched on yet. The admin finishes setting it up in Admin → App settings → Integrations.", "config");
    }
    if (res.status === 401 || res.status === 403) {
      console.warn(`[kling] Azure refused (${res.status}): ${detail}`);
      throw new MediaGenError("Vueio Video can't reach its camera right now. The admin checks Admin → App settings → Integrations.", "config");
    }
    if (/content.?policy|safety|moderation/i.test(text)) throw new MediaGenError("The content filter on Vueio's camera declined this shot. Reword it and try again.", "blocked");
    if ((res.status === 0 || res.status === 429 || res.status >= 500) && tries < 4 && Date.now() < deadline) {
      await sleep(5000 * 2 ** tries);
      continue;
    }
    console.warn(`[kling] couldn't start a clip (${res.status}): ${detail}`);
    throw new MediaGenError(`Vueio couldn't start filming this clip (${res.status || "no answer"}). Please try again.`);
  }
  for (;;) {
    if (Date.now() > deadline) throw new MediaGenError("Filming this clip took too long. Please try again.");
    await sleep(6000);
    const st = await fetch(`${s.base}/requests/${id}/status`, { headers: s.headers, signal: AbortSignal.timeout(60_000) }).catch(() => null);
    if (!st?.ok) continue;
    const status = String(((await st.json().catch(() => ({}))) as { status?: string }).status ?? "");
    if (status === "COMPLETED") break;
    if (/^(FAILED|CANCELED|CANCELLED|ERROR)$/i.test(status)) throw new MediaGenError("Vueio couldn't film this clip. Please try again, or reword the shot.");
  }
  const res = await fetch(`${s.base}/requests/${id}`, { headers: s.headers, signal: AbortSignal.timeout(60_000) });
  const out = (await res.json().catch(() => ({}))) as { video?: { url?: string }; detail?: unknown };
  const url = out.video?.url;
  if (!url) {
    const why = JSON.stringify(out.detail ?? out).slice(0, 200);
    if (/content.?policy|safety|moderation/i.test(why)) throw new MediaGenError("The content filter on Vueio's camera declined this shot. Reword it and try again.", "blocked");
    console.warn(`[kling] finished without a video: ${why}`);
    throw new MediaGenError("Vueio finished filming but no video came back. Please try again.");
  }
  let file = await fetch(url, { signal: AbortSignal.timeout(300_000) });
  if (file.status === 401 || file.status === 403) file = await fetch(url, { headers: s.headers, signal: AbortSignal.timeout(300_000) });
  if (!file.ok) throw new MediaGenError(`Saving the finished clip failed (${file.status}). Please try again.`);
  return Buffer.from(await file.arrayBuffer());
}

/**
 * A clip for the video tools: Kling when it's connected, else Vueio's own engine. A clip Kling's safety filter declines
 * isn't sent elsewhere; any other Kling failure falls back to the engine. Kling takes the frame's shape from `start`.
 */
export async function filmClip(o: OwnClipRequest, make: { kling: typeof klingClip; own: typeof ownClip; ready: typeof klingReady } = { kling: klingClip, own: ownClip, ready: klingReady }): Promise<Buffer> {
  if (o.start && (await make.ready())) {
    try {
      return await make.kling({ prompt: o.prompt, start: { mimeType: o.start.mime, base64: o.start.bytes.toString("base64") }, seconds: o.seconds, audio: false });
    } catch (e) {
      if (e instanceof MediaGenError && e.kind === "blocked") throw e;
      console.warn(`[kling] clip failed, using Vueio's engine: ${(e as Error).message.slice(0, 200)}`);
    }
  }
  return make.own(o);
}
