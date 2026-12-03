import "server-only";
import { geminiImage, mediaKey, MediaGenError, type Aspect, type RefImage } from "./gemini-media";
import { engineFirst, ownEngineAwake, ownEngineReady, ownImage } from "./own-video";
import { fluxImage, replicateReady } from "./replicate-video";
import { foundryImage, foundryReady } from "./azure-foundry";
import { showPreview } from "./preview";

/**
 * Every AI picture in the app goes through here. Vueio's own engine (Qwen-Image on the owner's GPU) makes it
 * when that GPU is already running, or when there's no Gemini key. Otherwise Gemini makes it: about 5¢ a picture,
 * where starting a GPU billed by the hour for one picture costs far more than the picture earns. When Gemini can't
 * (no key, or a key or billing problem the owner has to fix), FLUX.2 on Replicate makes it instead, so videos get real
 * pictures rather than stock footage.
 */
export async function makeImage(o: { prompt: string; refs?: RefImage[]; aspect: Aspect; size?: "1K" | "2K" }): Promise<{ bytes: Buffer; mimeType: string }> {
  const img = await makeImageFrom(o);
  // Shown in the jobs tray's live preview while a video is being made (nothing happens outside one).
  await showPreview({ bytes: img.bytes, mime: img.mimeType, label: "Picture" });
  return img;
}

/** How long the engine is left out of pictures after its GPU ran out of memory on one (it would again). */
export const ENGINE_OOM_REST_MS = 24 * 3600_000;
const OOM_ROW = "engine-pictures-oom";
/** The GPU couldn't hold the picture model: the same picture on the same GPU would fail the same way. */
export const isOutOfMemory = (e: unknown) => /out of memory|OutOfMemoryError|CUDA error: out of memory/i.test((e as Error)?.message ?? "");

async function engineRestingFromPictures(): Promise<boolean> {
  const { gdb } = await import("./db");
  const row = await gdb().get<{ id: string; value: { at: number } }>("kv", OOM_ROW).catch(() => null);
  return !!row && Date.now() - row.value.at < ENGINE_OOM_REST_MS;
}
async function engineRanOutOfMemory() {
  const { gdb } = await import("./db");
  await gdb().upsert("kv", { id: OOM_ROW, value: { at: Date.now() } }).catch(() => {});
}

/** The engine's picture, remembering when its GPU is too small for the picture model. */
async function enginePicture(o: { prompt: string; refs?: RefImage[]; aspect: Aspect }): Promise<{ bytes: Buffer; mimeType: string }> {
  try {
    const bytes = await ownImage({ prompt: o.prompt, refs: (o.refs ?? []).slice(0, 3).map((r) => ({ bytes: Buffer.from(r.base64, "base64"), mime: r.mimeType })), aspect: o.aspect });
    return { bytes, mimeType: "image/png" };
  } catch (e) {
    if (isOutOfMemory(e)) await engineRanOutOfMemory();
    throw e;
  }
}

async function makeImageFrom(o: { prompt: string; refs?: RefImage[]; aspect: Aspect; size?: "1K" | "2K" }): Promise<{ bytes: Buffer; mimeType: string }> {
  const cap = o.refs?.length ? "edit-pictures" : "pictures";
  const backup = !!(await mediaKey()) || (await replicateReady()) || (await foundryReady());
  // An engine whose GPU ran out of memory on a picture lately isn't woken for pictures again while a backup can make them.
  const resting = backup && (await engineRestingFromPictures());
  if (!resting && ((await ownEngineAwake(cap)) || (await engineFirst(cap)) || (!backup && (await ownEngineReady(cap))))) {
    try {
      return await enginePicture(o);
    } catch (e) {
      if (!backup || (e instanceof MediaGenError && e.kind === "blocked")) throw e;
      console.warn(`[pictures] Vueio's engine couldn't make this picture (${(e as Error).message.slice(0, 160)}); using the backup.`);
    }
  }
  // Azure's GPUs (FLUX Kontext on Azure AI Foundry): billed per picture to the owner's Azure credits, and keeps a
  // reference face. Any problem there falls through to the next maker.
  if (await foundryReady()) {
    try {
      return await foundryImage(o);
    } catch (e) {
      if (e instanceof MediaGenError && e.kind === "blocked") throw e;
      console.warn(`[pictures] Azure AI couldn't make this picture (${(e as Error).message.slice(0, 160)}); using the next maker.`);
    }
  }
  if (!(await mediaKey())) {
    if (await replicateReady()) return fluxImage(o);
    return geminiImage(o); // explains which key to add
  }
  try {
    return await geminiImage(o);
  } catch (e) {
    if (!(e instanceof MediaGenError && e.kind === "config")) throw e;
    // Gemini can't (no billing, a key problem): Vueio's own engine, waking it if it sleeps, then Flux.
    if (!resting && (await ownEngineReady(cap))) {
      try {
        console.warn(`[pictures] Gemini can't make pictures (${e.message.slice(0, 160)}); using Vueio's engine.`);
        return await enginePicture(o);
      } catch (own) {
        if (!(await replicateReady())) throw own;
      }
    }
    if (!(await replicateReady())) throw e;
    console.warn(`[pictures] Gemini can't make pictures (${e.message.slice(0, 160)}); using Flux on Replicate.`);
    return fluxImage(o);
  }
}

/** Whether the app can make AI pictures right now, and with what. */
export async function picturesReady(): Promise<"own" | "azure" | "gemini" | "flux" | null> {
  if (await ownEngineReady()) return "own";
  if (await foundryReady()) return "azure";
  if (await mediaKey()) return "gemini";
  return (await replicateReady()) ? "flux" : null;
}
