import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { effectsFor, filmSpec, sceneFrom, vfxFor } from "@/lib/movie-maker";
import { labPlan } from "@/lib/video-lab";

process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "ghost-post-vfx-"));
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || "0".repeat(64);

const shows = (visual: string, sfx = "") => vfxFor({ visual, edit: "", sfx });

describe("special effects a shot calls for", () => {
  it("reads gunfire, blasts, flames, storms, hits, sparks, smoke and blood from what the shot shows or sounds like", () => {
    expect(shows("Muzzle flash lights the alley as he opens fire")).toContain("gunfire");
    expect(shows("A dark stairwell", "gunshots echo")).toContain("gunfire");
    expect(shows("The car explodes behind them")).toContain("explosion");
    expect(shows("The warehouse is engulfed in flames")).toContain("fire");
    expect(shows("Lightning splits the sky over the levee")).toContain("lightning");
    expect(shows("She lands an uppercut")).toContain("impact");
    expect(shows("A welder throws a shower of sparks")).toContain("sparks");
    expect(shows("Thick smoke fills the hallway")).toContain("smoke");
    expect(shows("A bloody handprint on the glass")).toContain("blood");
    expect(shows("Blood drips down the mirror")).toContain("blood_drip");
  });

  it("stays calm for figures of speech, and never reads them from the narration", () => {
    for (const calm of ["Friends at a cookout, we had a blast", "A bowl of blood oranges on a table", "A comic delivers the punchline", "Lightning-fast hands on a keyboard", "The team kicks off the meeting"]) {
      expect(shows(calm), calm).toEqual([]);
    }
    expect(effectsFor({ visual: "A sales chart on a laptop", edit: "", sfx: "", narration: "Our sales exploded overnight" })).not.toContain("explosion");
  });

  it("lets flames bring their own embers and thick smoke its own haze", () => {
    const fx = effectsFor({ visual: "The house is on fire, thick smoke pours out", edit: "", sfx: "", narration: "" });
    expect(fx).toEqual(expect.arrayContaining(["fire", "smoke"]));
    expect(fx).not.toContain("embers");
    expect(fx).not.toContain("fog");
  });

  it("keeps blood to films labelled fiction", () => {
    const scene = { ...sceneFrom({ narration: "", visual: "A standoff", effects: ["blood", "blood_drip", "gunfire"] }, 0), image: "a.png", seconds: 4 };
    const fx = (fiction: boolean) => filmSpec({ scenes: [scene], grade: "noir", title: "", endCard: "", fiction }).scenes[0].effects as string[];
    expect(fx(true)).toEqual(expect.arrayContaining(["blood", "blood_drip", "gunfire"]));
    expect(fx(false)).toContain("gunfire");
    expect(fx(false)).not.toContain("blood");
    expect(fx(false)).not.toContain("blood_drip");
  });

  it("gives Video Lab shots the effects their pictures call for, and no blood in documentaries or ads", async () => {
    let asked = "";
    const write = (async (o: { user: string }) => {
      asked = o.user;
      return {
        title: "One Night",
        scenes: [
          { narration: "It ends here.", visual: "Gunshots ring out in the alley, a muzzle flash", effects: [], seconds: 5 },
          { narration: "", visual: "Blood on the floor of the bar", effects: ["blood"], seconds: 5 },
        ],
      };
    }) as never;
    const doc = await labPlan({ idea: "A night in the city", length: "s15", style: "documentary" }, write);
    expect(asked).not.toMatch(/blood/);
    expect(asked).toMatch(/seconds \(3-9\)/);
    expect(doc.scenes[0].effects).toContain("gunfire");
    expect(doc.scenes[1].effects).not.toContain("blood");
    const film = await labPlan({ idea: "A night in the city", length: "s15", style: "horror" }, write);
    expect(asked).toMatch(/blood_drip/);
    expect(film.scenes[0].effects).toContain("gunfire");
    expect(film.scenes[1].effects).toContain("blood");
  });
});

const py = process.env.MOVIE_PYTHON || "python3";
const canRender = (() => {
  try {
    execFileSync(py, ["-c", "import cv2, numpy, PIL"], { stdio: "ignore" });
    execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();
const script = (name: string) => path.join(process.cwd(), "scripts", "movie-motion", name);

/** The samples of the WAV sfx.py writes, after checking it is 48 kHz stereo 32-bit float. */
function samples(wav: Buffer) {
  expect(wav.toString("ascii", 0, 4) + wav.toString("ascii", 8, 12)).toBe("RIFFWAVE");
  let fmt = -1;
  for (let at = 12; at + 8 <= wav.length; ) {
    const id = wav.toString("ascii", at, at + 4);
    const size = wav.readUInt32LE(at + 4);
    if (id === "fmt ") fmt = at + 8;
    if (id === "data") {
      expect([wav.readUInt16LE(fmt), wav.readUInt16LE(fmt + 2), wav.readUInt32LE(fmt + 4), wav.readUInt16LE(fmt + 14)]).toEqual([3, 2, 48000, 32]);
      return new Float32Array(wav.buffer.slice(wav.byteOffset + at + 8, wav.byteOffset + at + 8 + size));
    }
    at += 8 + size + (size % 2);
  }
  throw new Error("the WAV has no data");
}

/** Loudness (RMS) of stereo samples between two times. */
function rms(pcm: Float32Array, from: number, to: number) {
  let sum = 0;
  const a = Math.floor(from * 48000) * 2;
  const b = Math.floor(to * 48000) * 2;
  for (let i = a; i < b; i++) sum += pcm[i] ** 2;
  return Math.sqrt(sum / Math.max(1, b - a));
}

describe.skipIf(!canRender)("the motion engine's special effects and their sound", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "ghost-post-vfx-render-"));
  const still = path.join(dir, "still.png");

  function film(fiction: boolean) {
    if (!existsSync(still)) execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc2=s=360x640", "-frames:v", "1", still]);
    const spec = {
      w: 270, h: 480, fps: 24, grade: "noir", fiction,
      scenes: [
        { image: still, dur: 2.0, move: "push_in", effects: ["gunfire", "blood"] },
        { image: still, dur: 2.5, move: "static", effects: ["explosion", "fire", "lightning", "sparks", "smoke", "impact", "blood_drip"] },
      ],
    };
    const tag = fiction ? "fiction" : "doc";
    writeFileSync(path.join(dir, `${tag}.json`), JSON.stringify(spec));
    const out = path.join(dir, `${tag}.mp4`);
    const cues = path.join(dir, `${tag}.cues.json`);
    execFileSync(py, [script("engine.py"), path.join(dir, `${tag}.json`), out, cues], { env: { ...process.env, MOVIE_DEPTH: "0" }, stdio: "ignore", timeout: 300_000 });
    return { out, cues, list: JSON.parse(readFileSync(cues, "utf8")) as { t: number; kind: string; pan: number }[] };
  }

  it("draws every effect, writes when each is heard, and builds a sound track timed to them", () => {
    const { out, cues, list } = film(true);
    const seconds = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", out]).toString());
    expect(seconds).toBeGreaterThan(4.3);
    expect(seconds).toBeLessThan(4.7);
    const kinds = new Set(list.map((c) => c.kind));
    for (const k of ["gunshot", "splat", "explosion", "fire", "thunder", "sparks", "impact"]) expect(kinds, k).toContain(k);
    expect(list.filter((c) => c.kind === "gunshot").every((c) => c.t < 2)).toBe(true); // the first shot
    expect(list.find((c) => c.kind === "explosion")!.t).toBeGreaterThanOrEqual(2); // the second shot starts at 2 s
    expect(list.every((c) => c.pan >= -1 && c.pan <= 1)).toBe(true);

    const wav = path.join(dir, "sfx.wav");
    execFileSync(py, [script("sfx.py"), cues, "4.5", wav], { stdio: "ignore", timeout: 120_000 });
    const pcm = samples(readFileSync(wav));
    expect(pcm.length).toBe(4.5 * 48000 * 2);
    const shot = list.find((c) => c.kind === "gunshot")!.t;
    expect(rms(pcm, 0, Math.max(0.05, shot - 0.05))).toBeLessThan(0.001); // silence before the first shot
    expect(rms(pcm, shot, shot + 0.1)).toBeGreaterThan(0.05); // then a gunshot
    let peak = 0;
    for (const v of pcm) peak = Math.max(peak, Math.abs(v));
    expect(peak).toBeGreaterThan(0.5);
    expect(peak).toBeLessThanOrEqual(0.8913); // the effects' limiter holds a pile of blasts under -1 dBFS, unclipped
  }, 400_000);

  it("leaves the blood out of a film that isn't fiction", () => {
    const { list } = film(false);
    expect(list.map((c) => c.kind)).not.toContain("splat");
    expect(list.map((c) => c.kind)).toContain("gunshot");
  }, 400_000);

  it("finishes a film without effect sounds rather than failing it", async () => {
    vi.resetModules();
    const { effectSounds } = await import("@/lib/movie-maker-render");
    expect(await effectSounds(path.join(dir, "missing.json"), 3, path.join(dir, "a.wav"))).toBeNull();
    writeFileSync(path.join(dir, "empty.json"), "[]");
    expect(await effectSounds(path.join(dir, "empty.json"), 3, path.join(dir, "b.wav"))).toBeNull();
    writeFileSync(path.join(dir, "cut.json"), '[{"t": 0.5, "kind": "imp');
    expect(await effectSounds(path.join(dir, "cut.json"), 3, path.join(dir, "b2.wav"))).toBeNull();
    writeFileSync(path.join(dir, "one.json"), JSON.stringify([{ t: 0.5, kind: "impact", pan: 0, gain: 1, seed: 0 }]));
    expect(await effectSounds(path.join(dir, "one.json"), 2, path.join(dir, "c.wav"))).toBe(path.join(dir, "c.wav"));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    process.env.MOVIE_PYTHON = path.join(dir, "no-such-python");
    try {
      expect(await effectSounds(path.join(dir, "one.json"), 2, path.join(dir, "d.wav"))).toBeNull();
      expect(warn).toHaveBeenCalledWith(expect.stringMatching(/effect sounds skipped/));
    } finally {
      if (py === "python3") delete process.env.MOVIE_PYTHON;
      else process.env.MOVIE_PYTHON = py;
      warn.mockRestore();
    }
  }, 120_000);
});
