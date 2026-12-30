import "server-only";
import { pick } from "./integrations";
import { foundryAuth } from "./azure-identity";
import { MediaGenError } from "./gemini-media";
import { sleep } from "./utils";

/**
 * MiniMax H3 Max on Microsoft Foundry: Motion Studio's "Vueio Motion Fast" engine. Its reference-to-video mode takes a
 * character picture and a motion clip and films the character dancing or moving like the clip, in seconds. It follows
 * the clip's style and rhythm, not every pose (Motion Pro and Vueio Engine follow the poses). Served by fal through
 * the owner's Foundry resource, like Kling (azure-kling.ts), and billed to that Azure subscription; needs no GPU quota.
 * Set up once in Azure: deploy Fal-MiniMax-H3-Max (format fal.ai, GlobalStandard) as "minimax-h3-max".
 * fal runs outside Microsoft's facilities: pictures, clips and prompts sent here go to fal.
 */
export const MINIMAX_ROUTE = "/providers/falai/v1/minimax/h3-max";
/** The deployment's name (Admin → Integrations, or AZURE_AI_MINIMAX_DEPLOYMENT); "off" switches it off. */
export const minimaxDeployment = async () => (await pick("azureMinimaxDeployment", "AZURE_AI_MINIMAX_DEPLOYMENT")).trim() || "minimax-h3-max";

/** The route on the Foundry resource behind `endpoint`, whatever form was pasted. An API Management gateway has none. */
export function minimaxBase(endpoint: string): string | null {
  let host: string;
  try {
    host = new URL(endpoint.trim()).host;
  } catch {
    return null;
  }
  if (!/\.(cognitiveservices|openai|services\.ai)\.azure\.com$/i.test(host)) return null;
  return `https://${host.split(".")[0]}.services.ai.azure.com${MINIMAX_ROUTE}`;
}

export type MinimaxAspect = "adaptive" | "16:9" | "9:16" | "1:1";
export interface MinimaxMotion {
  prompt: string;
  /** The character, as a JPEG. */
  image: Buffer;
  /** The motion clip, as an MP4. */
  video: Buffer;
  /** Seconds of footage: 2 to 15. */
  seconds: number;
  resolution: "768P" | "1080P";
  aspect: MinimaxAspect;
}

/** Lengths MiniMax H3 films: 2 to 15 seconds. */
export const minimaxSeconds = (s: number) => Math.min(15, Math.max(2, Math.round(s * 10) / 10));

/** The request body for one motion shot. Pure, so tests pin it down. */
export function minimaxRequest(deployment: string, o: MinimaxMotion) {
  return {
    model: deployment,
    prompt: o.prompt.slice(0, 2500),
    prompt_expansion_mode: "disabled",
    reference_image_urls: [`data:image/jpeg;base64,${o.image.toString("base64")}`],
    reference_video_urls: [`data:video/mp4;base64,${o.video.toString("base64")}`],
    duration: minimaxSeconds(o.seconds),
    resolution: o.resolution,
    aspect_ratio: o.aspect,
  };
}

// After Foundry says the deployment isn't there, it's left out for a while instead of failing every shot.
let missing: { at: number; why: string } | null = null;
const REST_MS = 30 * 60_000;
const OFF = "Vueio Motion Fast isn't switched on yet. The admin finishes setting it up in Admin → App settings → Integrations.";
const BLOCKED = "The content filter declined this shot. Try a different picture or clip, or reword the direction.";

async function setup(): Promise<{ base: string; headers: Record<string, string>; deployment: string } | null> {
  const deployment = await minimaxDeployment();
  if (deployment.toLowerCase() === "off") return null;
  const auth = await foundryAuth();
  if (!auth || auth.via === "apim") return null;
  const base = minimaxBase(auth.base);
  return base ? { base, headers: auth.headers, deployment } : null;
}

/** Whether Motion Fast can be used: the Foundry resource is connected and the deployment hasn't just been found missing. */
export async function minimaxReady(): Promise<boolean> {
  if (missing && Date.now() - missing.at < REST_MS) return false;
  return !!(await setup());
}
/** Tests only. */
export function resetMinimax() {
  missing = null;
}

const blocked = (s: string) => /content.?policy|safety|moderat|sensitive|flagged/i.test(s);

/**
 * One motion shot as an MP4: the character in `image` moving like the person in `video`. The deployment takes two
 * requests a minute (its quota in Azure), so a refused start (429) waits half a minute and asks again.
 */
export async function minimaxMotion(o: MinimaxMotion & { timeoutMs?: number }): Promise<Buffer> {
  const s = await setup();
  if (!s) throw new MediaGenError(OFF, "config");
  const deadline = Date.now() + (o.timeoutMs ?? 15 * 60_000);
  const body = JSON.stringify(minimaxRequest(s.deployment, o));
  let id = "";
  for (let tries = 0; !id; tries++) {
    const res = await fetch(`${s.base}/reference-to-video`, { method: "POST", headers: { ...s.headers, "Content-Type": "application/json" }, body, signal: AbortSignal.timeout(180_000) }).catch(
      (e: Error) => ({ ok: false, status: 0, text: async () => e.message }) as Response,
    );
    const text = await res.text();
    if (res.ok) {
      id = String((JSON.parse(text) as { request_id?: string }).request_id ?? "");
      if (!id) throw new MediaGenError("Vueio couldn't start filming this shot. Please try again.");
      break;
    }
    const detail = text.replace(/\s+/g, " ").slice(0, 300);
    if (res.status === 404 || /unknown_model|DeploymentNotFound|does not have access/i.test(text)) {
      missing = { at: Date.now(), why: detail };
      console.warn(`[minimax] not deployed on the Foundry resource: ${detail}`);
      throw new MediaGenError(OFF, "config");
    }
    if (res.status === 401 || res.status === 403) {
      console.warn(`[minimax] Azure refused (${res.status}): ${detail}`);
      throw new MediaGenError(OFF, "config");
    }
    if (blocked(text)) throw new MediaGenError(BLOCKED, "blocked");
    if ((res.status === 0 || res.status === 429 || res.status >= 500) && tries < 5 && Date.now() < deadline) {
      await sleep(res.status === 429 ? 30_000 : 5000 * 2 ** tries);
      continue;
    }
    console.warn(`[minimax] couldn't start a shot (${res.status}): ${detail}`);
    throw new MediaGenError(`Vueio couldn't start filming this shot (${res.status || "no answer"}). Please try again.`);
  }
  for (;;) {
    if (Date.now() > deadline) {
      await fetch(`${s.base}/requests/${id}/cancel`, { method: "PUT", headers: s.headers }).catch(() => {});
      throw new MediaGenError("Filming took too long. Please try again.");
    }
    await sleep(5000);
    const st = await fetch(`${s.base}/requests/${id}/status`, { headers: s.headers, signal: AbortSignal.timeout(60_000) }).catch(() => null);
    if (!st?.ok) continue;
    const status = String(((await st.json().catch(() => ({}))) as { status?: string }).status ?? "");
    if (status === "COMPLETED") break;
    if (/^(FAILED|CANCELED|CANCELLED|ERROR)$/i.test(status)) throw new MediaGenError("Vueio couldn't film this shot. Motion works best with one person fully in frame in both the picture and the clip. Please try again.");
  }
  const res = await fetch(`${s.base}/requests/${id}`, { headers: s.headers, signal: AbortSignal.timeout(60_000) });
  const out = (await res.json().catch(() => ({}))) as { video?: { url?: string }; detail?: unknown };
  const url = out.video?.url;
  if (!url) {
    const why = JSON.stringify(out.detail ?? out).slice(0, 300);
    console.warn(`[minimax] finished without a video: ${why}`);
    if (blocked(why)) throw new MediaGenError(BLOCKED, "blocked");
    throw new MediaGenError("Vueio finished filming but no video came back. Please try again.");
  }
  let file = await fetch(url, { signal: AbortSignal.timeout(300_000) });
  if (file.status === 401 || file.status === 403) file = await fetch(url, { headers: s.headers, signal: AbortSignal.timeout(300_000) });
  if (!file.ok) throw new MediaGenError(`Saving the finished shot failed (${file.status}). Please try again.`);
  return Buffer.from(await file.arrayBuffer());
}
