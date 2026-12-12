import "server-only";
import { azureToken } from "./azure-identity";
import { pick } from "./integrations";

/**
 * Azure AI Video Indexer (an ARM account, Microsoft.VideoIndexer/accounts). Vueio signs in with the server's managed
 * identity: Azure Resource Manager hands out an hour-long Video Indexer access token (the identity needs the
 * Contributor role on the Video Indexer account), and the Video Indexer API takes it on every call. No keys are kept.
 * Set the account's resource ID in Admin (videoIndexerResourceId) or VIDEO_INDEXER_RESOURCE_ID.
 */

const ARM = "https://management.azure.com";
const API = "https://api.videoindexer.ai";
const ARM_VERSION = "2025-04-01";
/** Every model, including the editorial shot types (wide, medium, close-up) a format study reads. Azure bills its video
 * and audio analysis together: $0.15 + $0.04 a minute at the list price (Dec 2026). */
export const STUDY_PRESET = "Advanced";
/** The longest video Vueio sends for a study. */
export const MAX_STUDY_SECONDS = 10 * 60;

export class IndexerError extends Error {
  constructor(
    message: string,
    public status?: number,
  ) {
    super(message);
  }
}

export const indexerResourceId = async () => (await pick("videoIndexerResourceId", "VIDEO_INDEXER_RESOURCE_ID")).trim().replace(/\/+$/, "");
export const indexerReady = async () => /^\/subscriptions\/[^/]+\/resourceGroups\/[^/]+\/providers\/Microsoft\.VideoIndexer\/accounts\/[^/]+$/i.test(await indexerResourceId());

type Account = { resourceId: string; accountId: string; location: string };
let account: Account | null = null;
let token: { value: string; exp: number; for: string } | null = null;
/** For tests: forget the cached account and token. */
export const resetIndexer = () => {
  account = null;
  token = null;
};

const armHeaders = async () => ({ Authorization: `Bearer ${await azureToken(`${ARM}/.default`)}`, "Content-Type": "application/json" });

/** Video Indexer's error text ({"ErrorType": "...", "Message": "..."}), in a sentence a person can act on. */
function why(body: unknown, status: number): string {
  const b = (body ?? {}) as { ErrorType?: string; Message?: string; error?: { code?: string; message?: string } };
  const type = b.ErrorType ?? b.error?.code ?? "";
  const msg = (b.Message ?? b.error?.message ?? "").slice(0, 300);
  if (status === 401 || status === 403 || /UNAUTHORIZED|AuthorizationFailed/i.test(type))
    return "Vueio isn't allowed to use the Video Indexer account. Give the server's managed identity the Contributor role on it.";
  if (/VIDEO_ALREADY_IN_PROGRESS/i.test(type)) return "Video Indexer is already studying this video.";
  if (/URL_UNREACHABLE|INVALID_INPUT|UNSUPPORTED/i.test(type)) return `Video Indexer couldn't read this video${msg ? `: ${msg}` : "."}`;
  if (/QUOTA|LIMIT|THROTTL/i.test(type) || status === 429) return "Video Indexer is busy right now. Try again in a minute.";
  return `Video Indexer: ${msg || type || `HTTP ${status}`}`;
}

/** The account's ID and region, read from Azure Resource Manager once. */
export async function indexerAccount(): Promise<Account> {
  const resourceId = await indexerResourceId();
  if (!(await indexerReady())) throw new IndexerError("Video Indexer isn't connected yet. An admin adds its account in Admin → Integrations.", 503);
  if (account?.resourceId === resourceId) return account;
  const res = await fetch(`${ARM}${resourceId}?api-version=${ARM_VERSION}`, { headers: await armHeaders(), cache: "no-store" });
  const j = (await res.json().catch(() => ({}))) as { location?: string; properties?: { accountId?: string } };
  if (!res.ok) throw new IndexerError(why(j, res.status), res.status);
  const accountId = j.properties?.accountId;
  const location = (j.location ?? "").toLowerCase().replace(/\s+/g, "");
  if (!accountId || !location) throw new IndexerError("The Video Indexer account didn't report its ID and region.");
  account = { resourceId, accountId, location };
  return account;
}

/** An account-wide access token (they last an hour; one is reused until 5 minutes before it runs out). */
async function accessToken(a: Account): Promise<string> {
  if (token && token.for === a.resourceId && token.exp - 5 * 60_000 > Date.now()) return token.value;
  const res = await fetch(`${ARM}${a.resourceId}/generateAccessToken?api-version=${ARM_VERSION}`, {
    method: "POST",
    headers: await armHeaders(),
    body: JSON.stringify({ permissionType: "Contributor", scope: "Account" }),
    cache: "no-store",
  });
  const j = (await res.json().catch(() => ({}))) as { accessToken?: string };
  if (!res.ok || !j.accessToken) throw new IndexerError(why(j, res.status), res.status);
  token = { value: j.accessToken, exp: Date.now() + 60 * 60_000, for: a.resourceId };
  return token.value;
}

async function call(path: string, init: RequestInit & { query?: Record<string, string> } = {}): Promise<Response> {
  const a = await indexerAccount();
  const q = new URLSearchParams({ ...(init.query ?? {}), accessToken: await accessToken(a) });
  return fetch(`${API}/${a.location}/Accounts/${a.accountId}${path}?${q}`, { ...init, cache: "no-store" });
}

/** Sends a video (a URL Video Indexer can download) to be studied. Returns Video Indexer's id for it. */
export async function indexVideo(o: { url: string; name: string; externalId?: string }): Promise<{ videoId: string; state: string }> {
  const res = await call("/Videos", {
    method: "POST",
    query: {
      name: o.name.slice(0, 80) || "Reference video",
      privacy: "Private",
      videoUrl: o.url,
      language: "auto",
      indexingPreset: STUDY_PRESET,
      streamingPreset: "NoStreaming",
      ...(o.externalId ? { externalId: o.externalId.slice(0, 120) } : {}),
    },
  });
  const j = (await res.json().catch(() => ({}))) as { id?: string; state?: string };
  if (!res.ok || !j.id) throw new IndexerError(why(j, res.status), res.status);
  return { videoId: j.id, state: j.state ?? "Uploaded" };
}

export interface IndexState {
  state: string;
  /** "45%" while it's being studied. */
  progress?: string;
  failure?: string;
  /** The whole index (insights) once the state is "Processed". */
  index?: unknown;
}

/** Where a video's study stands, with its insights once it's done. */
export async function videoIndex(videoId: string): Promise<IndexState> {
  const res = await call(`/Videos/${encodeURIComponent(videoId)}/Index`);
  const j = (await res.json().catch(() => ({}))) as { state?: string; videos?: { state?: string; processingProgress?: string; failureMessage?: string }[] };
  if (!res.ok) throw new IndexerError(why(j, res.status), res.status);
  const v = j.videos?.[0];
  const state = j.state ?? v?.state ?? "Processing";
  return { state, ...(v?.processingProgress ? { progress: v.processingProgress } : {}), ...(v?.failureMessage ? { failure: v.failureMessage } : {}), ...(state === "Processed" ? { index: j } : {}) };
}

/** Deletes the video and its insights from Video Indexer. A video that's already gone counts as deleted. */
export async function deleteIndexedVideo(videoId: string): Promise<void> {
  const res = await call(`/Videos/${encodeURIComponent(videoId)}`, { method: "DELETE" });
  if (!res.ok && res.status !== 404) throw new IndexerError(why(await res.json().catch(() => ({})), res.status), res.status);
}

/** A key frame of a studied video, as a JPEG. */
export async function keyFrame(videoId: string, thumbnailId: string): Promise<Response> {
  return call(`/Videos/${encodeURIComponent(videoId)}/Thumbnails/${encodeURIComponent(thumbnailId)}`, { query: { format: "Jpeg" } });
}
