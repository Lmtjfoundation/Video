import { describe, expect, it } from "vitest";
import { filmAspect, frameBrief, isTheater, normalizePlan, SCOPE_FRAMING, stillPrompt } from "@/lib/episode-studio/plan";
import { buildTimeline, captions, CREDITS_SECONDS, IDENT_SECONDS } from "@/lib/episode-studio/timeline";
import { cleanStudio, creditsRoll, DEFAULT_STUDIO } from "@/lib/episode-studio/theater";
import { mixGraph, muxArgs } from "@/lib/episode-studio/mix";

const raw = {
  series: "Second Line",
  title: "Brass & Blood",
  logline: "Four friends turn to the street after a stray bullet.",
  accent: "#E8C470",
  narrator: { voice: "en-US-AndrewMultilingualNeural", rate: "+2%" },
  cast: [
    { key: "locs", name: 'Dashon "Locs" Batiste', label: "Locs", role: "21 · the leader", look: "a 21-year-old Black man with long thin dreadlocks, black hoodie", voice: "en-US-DavisNeural", rate: "0%" },
    { key: "JOJO", name: "Jojo", role: "15", look: "a 15-year-old Black boy, white t-shirt, gold chain", voice: "not-a-voice" },
    { key: "N", name: "Bad", look: "reserved key" },
  ],
  beats: [
    {
      name: "cold open",
      mood: "warm",
      super: { title: "The 7th Ward", sub: "New Orleans" },
      shots: [
        { id: "s01", cast: [], still: "parade under the overpass", motion: "the crowd dances", seconds: 4.5, line: { speaker: "N", text: "Super Sunday. The whole ward comes out." }, fx: ["Rain", "lens flare", "lasers", "fog", "dust", "embers"], transition: "Whip" },
        { id: "s02", cast: ["LOCS", "JOJO", "GHOST"], still: "Locs and Jojo laughing", motion: "they laugh", seconds: 9, line: { speaker: "LOCS", style: "shouting", text: "Jojo, come here!" }, talking: true, impacts: [1, 20] },
        { id: "s02", cast: ["JOJO"], still: "Jojo dancing", motion: "he dances in place", seconds: 1 },
        { id: "s04", cast: [], still: "", motion: "missing still" },
      ],
    },
    { name: "rain", mood: "not-a-mood", shots: [{ id: "s05", cast: [], still: "rain", motion: "rain falls", line: { speaker: "WHO", text: "nobody" }, transition: "cut" }] },
  ],
};

const plan = normalizePlan(raw, "short");

describe("Theater format", () => {
  it("films in 16:9 and is cropped to scope, with the framing kept inside the crop", () => {
    expect(isTheater("2.39:1")).toBe(true);
    expect(isTheater("16:9")).toBe(false);
    expect(filmAspect("2.39:1")).toBe("16:9");
    expect(filmAspect("9:16")).toBe("9:16");
    expect(frameBrief("2.39:1")).toMatch(/2\.39:1/);
    const s = plan.beats[0].shots![0];
    expect(stillPrompt(plan, s, "2.39:1")).toContain(SCOPE_FRAMING);
    expect(stillPrompt(plan, s, "9:16")).not.toContain(SCOPE_FRAMING);
    expect(stillPrompt(plan, s)).toBe(stillPrompt(plan, s, "16:9"));
  });

  it("opens with the studio title and closes with the credits, moving every line and caption after the title", () => {
    const plain = buildTimeline(plan, { s01: 3, s02: 2 }, 4.89);
    const tl = buildTimeline(plan, { s01: 3, s02: 2 }, 4.89, { ident: "VUEIO PICTURES", credits: true });
    expect(tl.items[0]).toMatchObject({ kind: "card", style: "ident", text: "VUEIO PICTURES", start: 0, dur: IDENT_SECONDS });
    const last = tl.items[tl.items.length - 1];
    expect(last).toMatchObject({ kind: "card", style: "credits", dur: CREDITS_SECONDS, text: plan.title });
    expect(tl.total).toBeCloseTo(plain.total + IDENT_SECONDS + CREDITS_SECONDS, 2);
    expect(tl.voices.map((v) => v.start)).toEqual(plain.voices.map((v) => Math.round((v.start + IDENT_SECONDS) * 1000) / 1000));
    expect(captions(plan, tl)[0].start).toBeCloseTo(captions(plan, plain)[0].start + IDENT_SECONDS, 3);
    expect(last.start).toBeGreaterThanOrEqual(tl.voices[tl.voices.length - 1].start + tl.voices[tl.voices.length - 1].dur);
    expect(buildTimeline(plan, { s01: 3, s02: 2 }, 4.89, {})).toEqual(plain);
  });

  it("credits the characters and how the film was made, and nothing that isn't true", () => {
    const roll = creditsRoll(plan, { engine: "gemini", writersRoom: true });
    expect(roll[0]).toEqual({ kind: "title", text: "SECOND LINE" });
    expect(roll).toContainEqual({ kind: "subtitle", text: "Brass & Blood" });
    expect(roll).toContainEqual({ kind: "pair", left: 'Dashon "Locs" Batiste', right: "21 · THE LEADER" });
    expect(roll).toContainEqual({ kind: "pair", left: "Picture", right: "4K cinema camera" });
    expect(roll).toContainEqual({ kind: "pair", left: "Story & screenplay", right: "Vueio Writers Room" });
    expect(creditsRoll(plan, { engine: "own" })).toContainEqual({ kind: "pair", left: "Picture", right: "Vueio Video Engine" });
    expect(JSON.stringify(roll)).toMatch(/work of fiction/);
    expect(JSON.stringify(roll)).not.toMatch(/Azure|Gemini|Google|Microsoft|OpenAI|directed by|starring/i);
  });

  it("keeps a studio name short and printable", () => {
    expect(cleanStudio(" Bayou  Lights <script> ")).toBe("BAYOU LIGHTS SCRIPT");
    expect(cleanStudio("x")).toBeUndefined();
    expect(cleanStudio(undefined)).toBeUndefined();
    expect(cleanStudio("a".repeat(50))).toHaveLength(32);
    expect(DEFAULT_STUDIO).toBe("VUEIO PICTURES");
  });
});

describe("the mix", () => {
  const o = { parts: ["[0:a]anull[v0]", "[1:a]anull[m1]", "[2:a]anull[x2]"], voices: ["[v0]"], bed: ["[m1]"], accents: "[x2]" };
  it("stays stereo-only for social formats", () => {
    const g = mixGraph({ ...o, surround: false });
    expect(g).toContain("[out]");
    expect(g).not.toContain("[out51]");
  });
  it("adds 5.1 for Theater: dialogue in the centre, score and effects front and surround, the low end in the subwoofer", () => {
    const g = mixGraph({ ...o, surround: true });
    expect(g).toContain("[out]");
    expect(g).toMatch(/\[vox51\]pan=mono[^;]*\[C\]/);
    expect(g).toMatch(/lowpass=f=110[^;]*\[LFE\]/);
    expect(g).toMatch(/join=inputs=6:channel_layout=5\.1:map=0\.0-FL\|1\.0-FR\|2\.0-FC\|3\.0-LFE\|4\.0-BL\|5\.0-BR[^;]*\[out51\]$/);
    // every label made is used exactly once (ffmpeg refuses a graph that reuses or drops one)
    for (const label of ["vox", "key", "vox51", "ducked", "ducked51", "acc", "acc51", "fr", "sr", "lf", "FL", "FR", "C", "LFE", "SL", "SR"])
      expect(g.split(`[${label}]`).length - 1, label).toBe(2);
  });
  it("always delivers 48 kHz sound (loudnorm would hand on 192 kHz, which iPhones won't play)", () => {
    for (const surround of [false, true]) {
      const a = muxArgs(surround);
      expect(a[a.indexOf("-ar") + 1]).toBe("48000");
    }
    const t = muxArgs(true);
    expect(t).toContain("title=5.1 Surround");
    expect(t[t.indexOf("-ac:a:1") + 1]).toBe("6");
    expect(t.join(" ")).toContain("loudnorm=I=-18");
    expect(muxArgs(false).join(" ")).toContain("loudnorm=I=-14");
  });
});
