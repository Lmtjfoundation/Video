import { describe, expect, it } from "vitest";
import { normalizePlan, pronounceSsml } from "@/lib/episode-studio/plan";
import { allSrShots, cameraOf, GUARDRAILS, lengthForShots, lockedLook, normalizePackage, shotPrompt, toEpisodeRaw, toMarkdown, toSeriesPremise, toVideoIdea } from "@/lib/showrunner/doc";

const raw = {
  title: "Brass Hearts",
  logline: "A teenage snare drummer has one night to return a lost dog before the parade ends.",
  genre: "Family drama",
  tone: "warm, funny, tense at the turn",
  aesthetic: "photoreal 35mm film, natural skin texture, gentle grain",
  palette: "brass gold, deep teal shadows, warm skin",
  lighting: "golden hour sun turning to sodium streetlight",
  pacing: "quick 3-second inserts, longer holds on faces",
  music: "brass band second line groove, snare-led",
  accent: "#E8C470",
  narrator: { voice: "en-US-AndrewMultilingualNeural", rate: "+0%" },
  series: { name: "Brass Hearts", premise: "A drumline kid keeps rescuing the Treme.", seasonArc: "He earns his spot in the band.", episodes: [{ n: 1, title: "Second Line Dog", logline: "A lost dog." }] },
  characters: [
    { key: "milo", name: 'Milo "Sticks" Batiste', say: "MY-low", role: "15 · SNARE DRUMMER", age: "15, a lanky teenager", face: "dark brown skin, round face, bright eyes, gap-toothed grin", hair: "short twists", build: "lanky", wardrobe: "white band T-shirt, black jeans, red high-top sneakers", props: "a dented snare drum on a strap, two wooden drumsticks", demeanor: "restless, kind, jokes when nervous", voice: "en-US-JasonNeural" },
    { key: "VO", name: "Bad key", face: "x" },
    { key: "nana", name: "Nana Odette", age: "70s", face: "deep brown skin, laugh lines, gold-rimmed glasses", hair: "silver curls under a purple head wrap", build: "small, upright", wardrobe: "purple house dress, white apron", props: "", demeanor: "sharp, loving", voice: "not-a-voice" },
  ],
  locations: [{ key: "porch", name: "Odette's porch in the Treme", say: "truh-MAY", description: "a narrow shotgun-house porch with peeling blue paint and potted ferns", lighting: "low golden sun from the left" }],
  pronunciations: [{ word: "Tchoupitoulas", say: "chop-ih-TOO-lus" }],
  scenes: [
    {
      heading: "ext. odette's porch – golden hour",
      beat: "Cold open",
      purpose: "Meet Milo and the dog",
      location: "PORCH",
      mood: "golden",
      summary: "Milo finds a muddy dog on Nana's porch in the Treme.",
      shots: [
        { id: "1A", seconds: 9, cast: ["MILO", "GHOST"], framing: "Medium", frame: "Milo kneels by the porch steps, drum on his back", action: "he reaches out slowly and the dog sniffs his hand", camera: "fast whip pan", line: { speaker: "MILO", style: "cheerful", text: "Where you come from, Tchoupitoulas?" }, talking: true, post: { title: "the treme", sub: "new orleans" }, fx: ["dust", "lasers"], transition: "Light leak" },
        { id: "1A", seconds: 1, cast: ["NANA"], framing: "close up", frame: "Nana at the screen door", action: "she lowers her glasses", camera: "slow push-in", line: { speaker: "WHO", text: "nobody" } },
        { id: "1C", cast: [], framing: "insert", frame: "a muddy paw on the step", action: "the paw taps twice", camera: "", line: { speaker: "VO", text: "Every parade loses something." } },
      ],
    },
  ],
};

const meta = { id: "p1", kind: "series" as const, length: "short" as const, aspect: "9:16" as const, prompt: "a kid finds a dog at a parade", createdAt: "2026-11-29T00:00:00.000Z" };

describe("normalizePackage", () => {
  const pkg = normalizePackage(raw, meta);
  const shots = allSrShots(pkg);
  it("keeps real characters with known voices and drops reserved keys", () => {
    expect(pkg.characters.map((c) => c.key)).toEqual(["MILO", "NANA"]);
    expect(pkg.characters[1].voice).toBe("en-US-DavisNeural"); // unknown voice → a default
  });
  it("holds every shot to 3-6 seconds, unique ids, known cast and one valid line", () => {
    expect(shots.map((s) => s.id)).toEqual(["1A", "1Ax", "1C"]);
    expect(shots.map((s) => s.seconds)).toEqual([6, 3, 4]);
    expect(shots[0].cast).toEqual(["MILO"]);
    expect(shots[0].talking).toBe(true);
    expect(shots[1].line).toBeUndefined(); // unknown speaker
    expect(shots[2].line?.speaker).toBe("VO");
    expect(shots[0].fx).toEqual(["dust"]);
    expect(shots[0].transition).toBe("light_leak");
    expect(pkg.scenes[0].heading).toBe("EXT. ODETTE'S PORCH – GOLDEN HOUR");
  });
  it("replaces fast or unknown camera moves with controlled ones", () => {
    expect(shots[0].camera).toBe("slow dolly-in");
    expect(shots[1].camera).toBe("slow push-in");
    expect(cameraOf("crash zoom into her face")).toBe("slow dolly-in");
    expect(cameraOf("orbit around them")).toBe("slow dolly-in");
    expect(cameraOf("gentle pan left across the porch")).toBe("gentle pan left");
    expect(shots[1].framing).toBe("close-up");
    expect(normalizePackage({ ...raw, scenes: [{ ...raw.scenes[0], shots: [{ ...raw.scenes[0].shots[0], framing: "Medium close up", camera: "slow dolly in toward him" }] }] }, meta).scenes[0].shots[0]).toMatchObject({ framing: "medium close-up", camera: "slow dolly-in" });
  });
  it("collects pronunciations from the list, the names and the places", () => {
    expect(pkg.pronunciations).toEqual([
      { word: "Tchoupitoulas", say: "chop-ih-TOO-lus" },
      { word: "Milo", say: "MY-low" },
      { word: "Odette's porch in the Treme", say: "truh-MAY" },
    ]);
  });
  it("refuses a package with nothing to film", () => {
    expect(() => normalizePackage({ scenes: [] }, meta)).toThrow(/filmable shots/);
  });
});

describe("shot prompts", () => {
  const pkg = normalizePackage(raw, meta);
  it("repeats each character's full locked look in every shot they're in, never 'same as before'", () => {
    const s = pkg.scenes[0];
    const p = shotPrompt(pkg, s, s.shots[0]);
    expect(p).toContain(lockedLook(pkg.characters[0]));
    expect(p).toContain("red high-top sneakers");
    expect(p).toContain("dented snare drum");
    expect(p).not.toMatch(/same as before|as above|previous shot/i);
    expect(p).toContain("Setting: Odette's porch in the Treme, a narrow shotgun-house porch");
    expect(p).toContain("Camera: slow dolly-in");
    expect(p).toContain(GUARDRAILS);
    expect(p).toMatch(/No text, letters, numbers, subtitles, captions, logos, watermarks or lower-thirds/);
    expect(p).not.toContain("THE TREME"); // titles are post-production, never in the video
  });
  it("keeps the frame empty of the cast in a cast-less insert", () => {
    const s = pkg.scenes[0];
    expect(shotPrompt(pkg, s, s.shots[2])).toMatch(/No main characters in this shot/);
  });
});

describe("the document and the hand-offs", () => {
  const pkg = normalizePackage(raw, meta);
  it("puts the four parts in order, with phonetics in the script and titles as post notes", () => {
    const md = toMarkdown(pkg);
    const at = ["## 1 · Writers Room & Beat Sheet", "## 2 · Character & Location Bible", "## 3 · Script", "## 4 · Shot-by-Shot Video Prompts"].map((h) => md.indexOf(h));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(md).toContain("Tchoupitoulas (chop-ih-TOO-lus)?");
    expect(md).toContain('_POST: super "THE TREME / NEW ORLEANS"');
    expect(md).toContain("**Season arc:** He earns his spot in the band.");
  });
  it("becomes an Episode Studio plan that keeps the locked looks, lines, effects and pronunciations", () => {
    const plan = normalizePlan(toEpisodeRaw(pkg), lengthForShots(allSrShots(pkg).length), 4.89);
    expect(plan.cast[0].look).toBe(lockedLook(pkg.characters[0]));
    const shots = plan.beats.flatMap((b) => b.shots ?? []);
    expect(shots.map((s) => s.id)).toEqual(["1A", "1Ax", "1C"]);
    expect(shots[0].seconds).toBe(4.89); // held to what this camera films
    expect(shots[0].line).toEqual({ speaker: "MILO", style: "cheerful", text: "Where you come from, Tchoupitoulas?" });
    expect(shots[2].line?.speaker).toBe("N");
    expect(shots[0].transition).toBe("light_leak");
    expect(plan.beats[0].super).toEqual({ title: "THE TREME", sub: "NEW ORLEANS" });
    expect(plan.say).toContainEqual({ word: "Tchoupitoulas", say: "chop-ih-TOO-lus" });
    expect(lengthForShots(3)).toBe("teaser");
    expect(lengthForShots(20)).toBe("episode");
  });
  it("fits Video Lab's idea box and fills Series Studio's story", () => {
    expect(toVideoIdea(pkg).length).toBeLessThanOrEqual(2000);
    expect(toVideoIdea(pkg)).toContain("1A. he reaches out slowly");
    expect(toSeriesPremise(pkg)).toContain("Season arc: He earns his spot in the band.");
  });
});

describe("pronounceSsml", () => {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  it("tells the voice how to say hard words, whole words only, the longest first", () => {
    const say = [
      { word: "Orleans", say: "OR-lunz" },
      { word: "New Orleans", say: "new OR-lunz" },
      { word: "Treme", say: "truh-MAY" },
    ];
    expect(pronounceSsml(esc("From the Treme to New Orleans & back, Tremeville."), say, esc)).toBe('From the <sub alias="truh-MAY">Treme</sub> to <sub alias="new OR-lunz">New Orleans</sub> &amp; back, Tremeville.');
    expect(pronounceSsml("plain", undefined, esc)).toBe("plain");
  });
});
