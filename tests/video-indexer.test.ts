import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "ghost-post-indexer-"));
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || "0".repeat(64);
for (const k of ["SUPABASE_URL", "DATABASE_URL", "VIDEO_INDEXER_RESOURCE_ID"]) delete process.env[k];
vi.mock("@/lib/azure-identity", async (orig) => ({ ...(await orig<typeof import("@/lib/azure-identity")>()), azureToken: async () => "arm-token" }));

const RESOURCE = "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.VideoIndexer/accounts/vi-test";
const ARM = `https://management.azure.com${RESOURCE}`;
const API = "https://api.videoindexer.ai/eastus2/Accounts/acc-1";

/** A small Video Indexer index: a 30-second vertical episode with four shots, two speakers and a series card. */
const INDEX = {
  name: "Save the Rec S1E6",
  durationInSeconds: 30,
  videos: [
    {
      width: 1080,
      height: 1920,
      sourceLanguage: "en-US",
      insights: {
        shots: [
          { tags: ["CloseUp", "Indoor"], keyFrames: [{ instances: [{ thumbnailId: "t1" }] }], instances: [{ start: "0:00:00", end: "0:00:02.5" }] },
          { tags: ["Medium"], keyFrames: [{ instances: [{ thumbnailId: "t2" }] }], instances: [{ start: "0:00:02.5", end: "0:00:06" }] },
          { tags: ["Wide", "Outdoor"], keyFrames: [{ instances: [{ thumbnailId: "t3" }] }], instances: [{ start: "0:00:06", end: "0:00:12" }] },
          { tags: ["CloseUp"], instances: [{ start: "0:00:12", end: "0:00:30" }] },
        ],
        scenes: [{ instances: [{ start: "0:00:00", end: "0:00:12" }] }, { instances: [{ start: "0:00:12", end: "0:00:30" }] }],
        transcript: [
          { text: "Where is the money, Marcus?", speakerId: 1, instances: [{ start: "0:00:01.2", end: "0:00:03" }] },
          { text: "Behind the stage.", speakerId: 2, instances: [{ start: "0:00:04", end: "0:00:05" }] },
        ],
        speakers: [{ id: 1 }, { id: 2 }],
        ocr: [
          { text: "Season 1, Episode 6", instances: [{ start: "0:00:00.5", end: "0:00:02" }] },
          { text: "SAVE THE REC", instances: [{ start: "0:00:01", end: "0:00:02" }] },
          { text: "save the rec", instances: [{ start: "0:00:20", end: "0:00:21" }] },
        ],
        topics: [{ name: "Comedy", iabName: "Entertainment/Comedy", confidence: 0.9 }, { name: "Marcus Lee", confidence: 0.99 }],
        keywords: [{ text: "rec center", confidence: 0.8 }],
        audioEffects: [{ type: "Silence" }, { type: "Laughter" }],
        emotions: [{ type: "Joy", instances: [{ start: "0:00:00", end: "0:00:05" }] }],
        sentiments: [
          { sentimentType: "Positive", instances: [{ start: "0:00:00", end: "0:00:20" }] },
          { sentimentType: "Neutral", instances: [{ start: "0:00:20", end: "0:00:30" }] },
        ],
      },
    },
  ],
};

describe("Study a Video: reading Video Indexer's insights", () => {
  it("measures the format: rhythm, hook, shot sizes, dialogue and cards", async () => {
    const { studyFrom } = await import("@/lib/video-study");
    const s = studyFrom(INDEX);
    expect(s).toMatchObject({ name: "Save the Rec S1E6", duration: 30, width: 1080, height: 1920, language: "en-US", scenes: 2 });
    expect(s.shots.map((x) => x.thumb)).toEqual(["t1", "t2", "t3", undefined]);
    expect(s).toMatchObject({ avgShot: 7.5, minShot: 2.5, maxShot: 18, cutsPerMinute: 6, hook: 2.5, firstLine: 1.2 });
    expect(s.shotSizes).toEqual({ closeUp: 0.5, medium: 0.25, wide: 0.25 });
    expect(s).toMatchObject({ speakers: 2, wordsPerMinute: 16, episodeCards: true, sentiment: "positive" });
    expect(s.onScreenText.map((o) => o.text)).toEqual(["Season 1, Episode 6", "SAVE THE REC"]); // the repeat is dropped
    expect(s.sounds).toEqual(["Laughter"]); // silence isn't a sound
    expect(s.topics).toEqual(["Comedy"]); // categories only: a person's name isn't a topic
    expect(s.emotions).toEqual(["Joy"]);
  });

  it("copes with an empty or half-finished index", async () => {
    const { studyFrom, secs } = await import("@/lib/video-study");
    expect(studyFrom(null)).toMatchObject({ duration: 0, shots: [], avgShot: 0, cutsPerMinute: 0, firstLine: null, wordsPerMinute: null, sentiment: null });
    expect(secs("1:02:03.5")).toBe(3723.5);
    expect(secs("garbage")).toBe(0);
    expect(secs(undefined)).toBe(0);
  });

  it("hands Episode Studio the format only, never the reference's words, names or story", async () => {
    const { studyFrom, formatBrief } = await import("@/lib/video-study");
    const brief = formatBrief(studyFrom(INDEX));
    expect(brief).toMatch(/^FORMAT TO FOLLOW .*copy its format only, never its characters, names, story, lines, music or branding/);
    expect(brief).toContain("about 30 seconds");
    expect(brief).toContain("4 shots, 7.5s each on average (shortest 2.5s, longest 18s), about 6 cuts a minute");
    expect(brief).toContain("the first shot holds 2.5s; the first line is spoken at 1.2s");
    expect(brief).toContain("50% close-ups, 25% medium shots, 25% wide shots");
    expect(brief).toContain("2 speakers, about 16 words a minute");
    expect(brief).toContain("series title cards");
    expect(brief).toContain("laughter");
    expect(brief).toContain("positive overall, joy");
    for (const leak of ["Marcus", "money", "Behind the stage", "SAVE THE REC", "Season 1, Episode 6", "rec center", "Save the Rec"]) expect(brief, leak).not.toContain(leak);
  });

  it("reads a real Video Indexer index (Vueio's 28-second effects demo, Advanced preset)", async () => {
    const { studyFrom, formatBrief, plainName } = await import("@/lib/video-study");
    const s = studyFrom(JSON.parse(readFileSync("tests/fixtures/video-indexer-effects-demo.json", "utf8")));
    expect(s).toMatchObject({ duration: 28, width: 1080, height: 1350, language: "en-US", scenes: 4, cutsPerMinute: 17.1, hook: 4.4, firstLine: null, wordsPerMinute: null });
    expect(s.shots).toHaveLength(9);
    expect(s.shots.every((x) => x.thumb)).toBe(true); // every shot has a key frame
    expect(s.shotSizes).toEqual({ closeUp: 1, medium: 0, wide: 0 });
    expect(s.sounds).toEqual(["Gunshot or explosion"]);
    expect(s.onScreenText.length).toBeGreaterThan(0);
    const brief = formatBrief(s);
    expect(brief).toContain("- Shot sizes: 100% close-ups.");
    expect(brief).toContain("- Sound: gunshot or explosion.");
    expect(brief).not.toMatch(/\b0% /); // no empty shot sizes
    for (const leak of ["FICTION", "Lightning", "Gunfire", "Blood drips"]) expect(brief, leak).not.toContain(leak); // its on-screen words stay out
    expect([plainName("GunshotOrExplosion"), plainName("Joy"), plainName("crowd_noise")]).toEqual(["Gunshot or explosion", "Joy", "Crowd noise"]);
  });

  it("picks the Episode Studio length and frame closest to the reference", async () => {
    const { episodeLengthFor, episodeAspectFor } = await import("@/lib/video-study");
    expect([episodeLengthFor(30), episodeLengthFor(45), episodeLengthFor(60), episodeLengthFor(105), episodeLengthFor(106), episodeLengthFor(600)]).toEqual(["teaser", "teaser", "short", "short", "episode", "episode"]);
    expect(episodeAspectFor({ width: 1080, height: 1920 })).toBe("9:16");
    expect(episodeAspectFor({ width: 1920, height: 1080 })).toBe("16:9");
    expect(episodeAspectFor({})).toBe("9:16");
  });
});

describe("Study a Video: the Video Indexer client", () => {
  beforeEach(async () => {
    vi.unstubAllGlobals();
    delete process.env.VIDEO_INDEXER_RESOURCE_ID;
    (await import("@/lib/video-indexer")).resetIndexer();
  });

  it("is off until a Video Indexer account's resource ID is set", async () => {
    const { indexerReady, indexVideo } = await import("@/lib/video-indexer");
    expect(await indexerReady()).toBe(false);
    process.env.VIDEO_INDEXER_RESOURCE_ID = "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Storage/storageAccounts/x";
    expect(await indexerReady()).toBe(false);
    process.env.VIDEO_INDEXER_RESOURCE_ID = `${RESOURCE}/`;
    expect(await indexerReady()).toBe(true);
    process.env.VIDEO_INDEXER_RESOURCE_ID = "";
    await expect(indexVideo({ url: "https://x/v.mp4", name: "v" })).rejects.toMatchObject({ status: 503 });
  });

  it("signs in with the managed identity, sends a private Advanced study and reuses its access token", async () => {
    process.env.VIDEO_INDEXER_RESOURCE_ID = RESOURCE;
    const calls: string[] = [];
    let tokens = 0;
    let polls = 0;
    vi.stubGlobal("fetch", vi.fn(async (u: string, init?: RequestInit) => {
      const url = String(u);
      const method = init?.method ?? "GET";
      calls.push(`${method} ${url.split("?")[0]}`);
      if (url.startsWith(`${ARM}/`) || url.startsWith(`${ARM}?`)) expect((init?.headers as Record<string, string>).Authorization).toBe("Bearer arm-token");
      if (method === "GET" && url === `${ARM}?api-version=2025-04-01`) return Response.json({ location: "East US 2", properties: { accountId: "acc-1" } });
      if (method === "POST" && url === `${ARM}/generateAccessToken?api-version=2025-04-01`) {
        expect(JSON.parse(String(init?.body))).toEqual({ permissionType: "Contributor", scope: "Account" });
        tokens++;
        return Response.json({ accessToken: "vi-token" });
      }
      if (url.startsWith(`${API}/Videos?`) && method === "POST") {
        const q = new URL(url).searchParams;
        expect(Object.fromEntries(q)).toMatchObject({ name: "Pilot", privacy: "Private", videoUrl: "https://app.example/api/media/file/u/m.mp4?sig=x", language: "auto", indexingPreset: "Advanced", streamingPreset: "NoStreaming", externalId: "media-1", accessToken: "vi-token" });
        return Response.json({ id: "vid-1", state: "Uploaded" });
      }
      if (url.startsWith(`${API}/Videos/vid-1/Index?`)) return Response.json(++polls < 2 ? { state: "Processing", videos: [{ processingProgress: "40%" }] } : { ...INDEX, state: "Processed" });
      if (url.startsWith(`${API}/Videos/gone?`) && method === "DELETE") return Response.json({ ErrorType: "VIDEO_NOT_FOUND" }, { status: 404 });
      return Response.json({}, { status: 500 });
    }));
    const vi_ = await import("@/lib/video-indexer");
    expect(await vi_.indexVideo({ url: "https://app.example/api/media/file/u/m.mp4?sig=x", name: "Pilot", externalId: "media-1" })).toEqual({ videoId: "vid-1", state: "Uploaded" });
    expect(await vi_.videoIndex("vid-1")).toEqual({ state: "Processing", progress: "40%" });
    const done = await vi_.videoIndex("vid-1");
    expect(done.state).toBe("Processed");
    expect(done.index).toMatchObject({ name: "Save the Rec S1E6" });
    await expect(vi_.deleteIndexedVideo("gone")).resolves.toBeUndefined(); // already gone counts as deleted
    expect(tokens).toBe(1); // one access token for all four calls
    expect(calls.filter((c) => c === `GET ${ARM}`)).toHaveLength(1); // the account is read once
  });

  it("explains a missing role in words an admin can act on", async () => {
    process.env.VIDEO_INDEXER_RESOURCE_ID = RESOURCE;
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ error: { code: "AuthorizationFailed", message: "no access" } }, { status: 403 })));
    const { indexVideo } = await import("@/lib/video-indexer");
    await expect(indexVideo({ url: "https://x/v.mp4", name: "v" })).rejects.toThrow(/managed identity the Contributor role/);
  });

  it("says when Video Indexer can't download the video", async () => {
    process.env.VIDEO_INDEXER_RESOURCE_ID = RESOURCE;
    vi.stubGlobal("fetch", vi.fn(async (u: string, init?: RequestInit) => {
      const url = String(u);
      if (url === `${ARM}?api-version=2025-04-01`) return Response.json({ location: "eastus2", properties: { accountId: "acc-1" } });
      if (url.startsWith(`${ARM}/generateAccessToken`)) return Response.json({ accessToken: "vi-token" });
      if (url.startsWith(`${API}/Videos?`) && init?.method === "POST") return Response.json({ ErrorType: "URL_UNREACHABLE", Message: "The video URL is unreachable." }, { status: 400 });
      return Response.json({}, { status: 500 });
    }));
    const { indexVideo } = await import("@/lib/video-indexer");
    await expect(indexVideo({ url: "https://x/v.mp4", name: "v" })).rejects.toThrow("Video Indexer couldn't read this video: The video URL is unreachable.");
  });
});
