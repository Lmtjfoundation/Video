import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  animateInput,
  cleanMotionRequest,
  clipBounds,
  creditsFor,
  directorBrief,
  ENGINE_DIRECTOR_PICTURES,
  ENGINE_LABEL,
  ENGINE_SECONDS,
  engineDirectorBrief,
  engineOf,
  FAST_SECONDS,
  MOTION_LIMITS,
  MOTION_RATES,
  motionTitle,
  planMotion,
  proInput,
  swapPrompt,
  transferPrompt,
  type MotionRequest,
} from "@/lib/motion-plan";
import { CREDIT_COST } from "@/lib/plans";

const dir = mkdtempSync(path.join(tmpdir(), "vueio-motion-test-"));
process.env.DATA_DIR = dir;
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || "0".repeat(64);
for (const k of ["SUPABASE_URL", "DATABASE_URL", "GEMINI_API_KEY", "ANTHROPIC_API_KEY", "VIDEO_ENGINE_URL", "VIDEO_ENGINE_TOKEN", "REPLICATE_API_TOKEN", "AZURE_STORAGE_CONNECTION_STRING"]) delete process.env[k];

/** Same list as tests/own-brand.test.ts: customer-facing words never name an AI vendor. */
const VENDORS = /\b(Gemini|Google|Veo|ElevenLabs|Seedance|ByteDance|Replicate|OpenArt|Mootion|Artlist|Kokoro|Claude|Anthropic|Flux|Qwen|Wan 2|Chatterbox|ACE-Step|MuseTalk)\b/;
const CLOUD = { engine: false, engineSwap: false, cloud: true };
const GPU = { engine: true, engineSwap: true, cloud: false };
const BOTH = { engine: true, engineSwap: true, cloud: true };
const NONE = { engine: false, engineSwap: false, cloud: false };
/** Only Motion Fast on Azure: no GPU of Vueio's own and no cloud engines. */
const FAST = { engine: false, engineSwap: false, cloud: false, fast: true };
/** A GPU engine from before Character swap and Director shots: motion transfer only. */
const OLD_GPU = { engine: true, engineSwap: false, cloud: false };

/** A request with `n` clips of `len` seconds, all performed by the one character. */
const transfer = (o: Partial<Record<string, unknown>> = {}, n = 1, len = 4): MotionRequest =>
  cleanMotionRequest({
    workflow: "transfer",
    characters: [{ mediaId: "med_hero", name: "Mia" }],
    clips: Array.from({ length: n }, (_, i) => ({ mediaId: `med_clip${i}`, start: 0, length: len, character: 0 })),
    ...o,
  });

describe("Motion Studio plan", () => {
  it("picks the best engine that's switched on", () => {
    expect(engineOf({ workflow: "transfer", engine: "auto" }, BOTH)).toBe("pro");
    expect(engineOf({ workflow: "transfer", engine: "auto" }, GPU)).toBe("engine");
    expect(engineOf({ workflow: "transfer", engine: "animate" }, GPU)).toBe("animate");
    // Character swap and Director: the cloud when it's on, Vueio Engine when it's off or when the person picks it.
    expect(engineOf({ workflow: "swap", engine: "auto" }, BOTH)).toBe("swap");
    expect(engineOf({ workflow: "swap", engine: "pro" }, BOTH)).toBe("swap"); // a motion-transfer pick doesn't carry over
    expect(engineOf({ workflow: "swap", engine: "engine" }, BOTH)).toBe("engine");
    expect(engineOf({ workflow: "swap", engine: "auto" }, GPU)).toBe("engine");
    expect(engineOf({ workflow: "director", engine: "auto" }, BOTH)).toBe("director");
    expect(engineOf({ workflow: "director", engine: "engine" }, BOTH)).toBe("engine");
    expect(engineOf({ workflow: "director", engine: "animate" }, GPU)).toBe("engine");
  });

  it("prices every started second of footage at the engine's rate", () => {
    const p = planMotion(transfer({ engine: "pro", quality: "high", clips: [{ mediaId: "med_a", length: 5, character: 0 }, { mediaId: "med_b", length: 7.3, character: 0 }] }), CLOUD);
    expect(p.problems).toEqual([]);
    expect(p.shots.map((s) => s.credits)).toEqual([5 * 12, 8 * 12]);
    expect(p.credits).toBe(156);
    expect(planMotion(transfer({ engine: "pro", quality: "standard" }, 1, 4), CLOUD).credits).toBe(4 * MOTION_RATES.pro.standard);
    expect(planMotion(transfer({ engine: "animate", quality: "high" }, 2, 3), CLOUD).credits).toBe(6 * MOTION_RATES.animate.high);
    expect(planMotion(transfer({ engine: "engine" }, 1, 4.5), GPU).credits).toBe(5 * CREDIT_COST.editSecond);
    expect(planMotion(transfer({ workflow: "swap", quality: "standard" }, 1, 10), CLOUD).credits).toBe(10 * MOTION_RATES.animate.standard);
    expect(creditsFor("pro", "high", 0.2)).toBe(12); // at least one second
    const d = planMotion(transfer({ workflow: "director", seconds: 12 }, 2, 5), CLOUD);
    expect(d.engine).toBe("director");
    expect(d.shots).toEqual([]);
    expect(d.credits).toBe(12 * CREDIT_COST.seedanceSecond);
  });

  it("keeps every cloud rate at least 1.4 times its cost, like the rest of Vueio", () => {
    // 1 credit is about 2¢ of cost (src/lib/plans.ts). Published per-second costs (Dec 2026): Motion Pro 12.6¢ at 720p
    // and 16.8¢ at 1080p; Animate and Swap 7.5¢ at 480p and 15¢ at 720p.
    const margin = (credits: number, cents: number) => (credits * 2) / cents;
    expect(margin(MOTION_RATES.pro.standard, 12.6)).toBeGreaterThanOrEqual(1.4);
    expect(margin(MOTION_RATES.pro.high, 16.8)).toBeGreaterThanOrEqual(1.4);
    expect(margin(MOTION_RATES.animate.standard, 7.5)).toBeGreaterThanOrEqual(1.4);
    expect(margin(MOTION_RATES.animate.high, 15)).toBeGreaterThanOrEqual(1.4);
    expect(MOTION_RATES.engine).toBe(CREDIT_COST.editSecond);
    expect(MOTION_RATES.director).toBe(CREDIT_COST.seedanceSecond);
  });

  it("holds each clip to what its engine can film", () => {
    expect(clipBounds("engine", "clip")).toEqual({ min: 1, max: ENGINE_SECONDS });
    expect(clipBounds("pro", "clip")).toEqual({ min: 3, max: 30 });
    expect(clipBounds("pro", "picture")).toEqual({ min: 3, max: 10 });
    expect(planMotion(transfer({ engine: "engine" }, 1, 6), GPU).problems).toEqual(["Clip 1 is 6 s; Vueio Engine films up to 5 s a clip. Trim it."]);
    expect(planMotion(transfer({ engine: "pro", orientation: "picture" }, 1, 12), CLOUD).problems[0]).toMatch(/up to 10 s a clip while the character faces the way the picture does \(follow the clip for up to 30 s\)/);
    expect(planMotion(transfer({ engine: "pro", orientation: "clip" }, 1, 12), CLOUD).problems).toEqual([]);
    expect(planMotion(transfer({ engine: "pro" }, 1, 2), CLOUD).problems).toEqual(["Clip 1 is 2 s; Vueio Motion Pro needs at least 3 s."]);
  });

  it("says what's missing in plain words", () => {
    expect(planMotion(transfer({ workflow: "swap", engine: "engine" }), CLOUD).problems[0]).toBe("Vueio Engine isn't switched on yet. The admin turns it on in Admin → App settings → Integrations.");
    expect(planMotion(transfer({ workflow: "director" }), NONE).problems[0]).toMatch(/^Vueio Engine isn't switched on yet/);
    // An engine that isn't updated for them yet: motion transfer still films; Swap and Director say what's missing.
    expect(planMotion(transfer({}), OLD_GPU)).toMatchObject({ engine: "engine", problems: [] });
    expect(planMotion(transfer({ workflow: "swap" }), OLD_GPU).problems).toEqual(["Vueio Engine isn't switched on for Character swap yet. The admin turns it on by updating Vueio's engine."]);
    expect(planMotion(transfer({ workflow: "director" }), OLD_GPU).problems).toEqual(["Vueio Engine isn't switched on for Director shots yet. The admin turns it on by updating Vueio's engine."]);
    expect(planMotion(transfer({ workflow: "swap" }), { ...OLD_GPU, cloud: true })).toMatchObject({ engine: "swap", problems: [] }); // Auto uses the cloud
    expect(planMotion(transfer({ engine: "engine" }), CLOUD).problems[0]).toMatch(/^Vueio Engine isn't switched on yet/);
    expect(planMotion(transfer({ characters: [] }), BOTH).problems).toContain("Add a picture of who performs the motion.");
    expect(planMotion(transfer({ clips: [] }), BOTH).problems).toContain("Add at least one motion clip.");
    expect(planMotion(transfer({ clips: [{ mediaId: "med_a", length: 4, character: 3 }] }), BOTH).problems).toContain("Clip 1: choose who performs it.");
    expect(planMotion(transfer({ clips: [{ mediaId: "med_a", length: 4, character: -1 }] }), BOTH).problems).toContain("Clip 1: choose who performs it.");
  });

  it("caps the Director's references and shot length", () => {
    const over = planMotion(transfer({ workflow: "director", cameraClip: { mediaId: "med_cam", start: 0, length: 8 } }, 3, 9), CLOUD);
    expect(over.problems).toEqual(["Vueio Director takes up to 30 s of reference clips in all (now 35 s). Trim them."]);
    expect(planMotion(transfer({ workflow: "director" }, 3, 10), CLOUD).problems).toEqual([]);
    expect(planMotion(transfer({ workflow: "director", cameraClip: { mediaId: "med_cam", start: 0, length: 1 } }, 1, 4), CLOUD).problems).toEqual(["The camera clip needs at least 2 s."]);
    // Out-of-range lengths are pulled into 4–30 s when cleaned.
    expect(transfer({ workflow: "director", seconds: 90 }).seconds).toBe(MOTION_LIMITS.directorSeconds.max);
    expect(transfer({ workflow: "director", seconds: 1 }).seconds).toBe(MOTION_LIMITS.directorSeconds.min);
  });

  it("plans Character swap and the Director on Vueio Engine, saying what it leaves out", () => {
    const swap = planMotion(transfer({ workflow: "swap" }, 2, 4.2), GPU);
    expect(swap).toMatchObject({ engine: "engine", problems: [], notes: [] });
    expect(swap.shots.map((s) => s.credits)).toEqual([5 * CREDIT_COST.editSecond, 5 * CREDIT_COST.editSecond]);
    expect(planMotion(transfer({ workflow: "swap" }, 1, 8), GPU).problems).toEqual(["Clip 1 is 8 s; Vueio Engine films up to 5 s a clip. Trim it."]);
    // The Director on Vueio Engine films as long as the first clip (up to 5 s), whatever shot length was set for the cloud.
    const d = planMotion(transfer({ workflow: "director", seconds: 20 }, 1, 4.5), GPU);
    expect(d).toMatchObject({ engine: "engine", shots: [], seconds: 4.5, credits: 5 * CREDIT_COST.editSecond, problems: [], notes: [] });
    expect(planMotion(transfer({ workflow: "director" }, 1, 7), GPU).problems).toEqual(["Clip 1 is 7 s; Vueio Engine films up to 5 s a clip. Trim it."]);
    expect(planMotion(transfer({ workflow: "director", clips: [] }), GPU)).toMatchObject({ seconds: 0, credits: 0, problems: ["Add at least one motion clip."] });
    const full = planMotion(
      transfer({
        workflow: "director",
        engine: "engine",
        characters: [{ mediaId: "med_a", name: "Mia" }, { mediaId: "med_b", name: "Theo" }, { mediaId: "med_c" }],
        places: ["med_p"],
        styles: ["med_s"],
        cameraClip: { mediaId: "med_cam", start: 0, length: 5 },
        nativeSound: true,
        soundtrack: "med_song",
        clips: [{ mediaId: "med_v0", length: 4, character: 1 }, { mediaId: "med_v1", length: 40, character: 0 }],
      }),
      BOTH,
    );
    expect(full.engine).toBe("engine");
    expect(full.problems).toEqual([]); // only the first clip is filmed, so the second one's length doesn't matter
    expect(full.credits).toBe(4 * CREDIT_COST.editSecond);
    expect(full.notes).toEqual([
      "Vueio Engine follows the first motion clip only; the cloud Director uses all of them.",
      "Vueio Engine keeps the motion clip's own camera; camera moves and camera clips need the cloud Director.",
      "Vueio Engine leaves out the look pictures; describe the look in the direction instead.",
      `Vueio Engine follows ${ENGINE_DIRECTOR_PICTURES} pictures: the performer first, then the other characters, then the settings.`,
      "Vueio Engine doesn't make sound of its own; your soundtrack plays under the shot.",
    ]);
    expect(planMotion(transfer({ workflow: "director", nativeSound: true, keepSound: false }), GPU).notes).toEqual(["Vueio Engine doesn't make sound of its own; the shot is silent."]);
    // Who still needs a performer: every clip, filmed or not.
    expect(planMotion(transfer({ workflow: "director", clips: [{ mediaId: "med_a", length: 4, character: 0 }, { mediaId: "med_b", length: 4, character: 5 }] }), GPU).problems).toEqual(["Clip 2: choose who performs it."]);
  });

  it("words Character swap and the Director for Vueio Engine", () => {
    const req = transfer({ workflow: "swap", direction: "Warm evening light.", clips: [{ mediaId: "med_a", length: 4, character: 0, note: "keeps the hat on" }] });
    const swap = swapPrompt(req, req.clips[0]);
    expect(swap.startsWith("The person in the clip becomes the character from the reference picture")).toBe(true);
    expect(swap).toContain("The scene, the lighting and the camera stay the same. Warm evening light. keeps the hat on");
    expect(swapPrompt({ ...req, direction: "x".repeat(4000) }, req.clips[0]).length).toBe(1500);
    const d = cleanMotionRequest({
      workflow: "director",
      characters: [{ mediaId: "med_mia", name: "Mia" }, { mediaId: "med_theo", name: "Theo" }, { mediaId: "med_ava", name: "Ava" }, { mediaId: "med_kai", name: "Kai" }],
      clips: [{ mediaId: "med_tango", length: 4, character: 1, note: "leads the turn" }],
      places: ["med_street", "med_park"],
      styles: ["med_neon"],
      direction: "A slow tango in the rain.",
    });
    const b = engineDirectorBrief(d);
    expect(b.pictures).toEqual(["med_theo", "med_mia", "med_ava"]); // the performer first, at most three
    expect(b.prompt).toBe(
      "A slow tango in the rain. Theo, Mia and Ava look exactly as in the reference pictures: the same face, hair, body and clothes. Theo performs the movement from the clip (leads the turn). One continuous cinematic shot.",
    );
    expect(b.prompt).not.toMatch(/\[(Image|Video|Audio)\d\]/); // the engine reads no citations
    const solo = engineDirectorBrief({ ...d, characters: d.characters.slice(0, 1), clips: [{ ...d.clips[0], character: 0, note: "" }], direction: "" });
    expect(solo.pictures).toEqual(["med_mia", "med_street", "med_park"]); // settings fill the free pictures
    expect(solo.prompt).toBe(
      "Mia looks exactly as in the reference pictures: the same face, hair, body and clothes. The scene takes place in the setting from the reference pictures. Mia performs the movement from the clip. One continuous cinematic shot.",
    );
  });

  it("cleans whatever the page sends", () => {
    const r = cleanMotionRequest({
      workflow: "nope",
      engine: "turbo",
      characters: [{ mediaId: "med_a", name: "Mia [Image9] {x} <b>\u0007" }, { mediaId: "../../etc/passwd" }, { mediaId: "med_b" }, { mediaId: "med_c" }, { mediaId: "med_d" }, { mediaId: "med_e" }],
      clips: Array.from({ length: 12 }, (_, i) => ({ mediaId: `med_v${i}`, start: -5, length: 500, character: 1.6, note: "x".repeat(400) })),
      places: ["med_p"],
      styles: ["med_s"],
      cameraClip: { mediaId: "med_cam", length: 5 },
      soundtrack: "not an id!",
      direction: "Dance [Video2]\n\n\n\nslowly\u0000",
      camera: "zoom-crash",
      frame: "4:3",
      seconds: "abc",
    });
    expect(r.workflow).toBe("transfer");
    expect(r.engine).toBe("auto");
    expect(r.characters.map((c) => c.mediaId)).toEqual(["med_a", "med_b", "med_c", "med_d"]);
    expect(r.characters[0].name).toBe("Mia Image9 x b");
    expect(r.clips).toHaveLength(MOTION_LIMITS.clips.transfer);
    expect(r.clips[0]).toMatchObject({ start: 0, length: 120, character: 2 });
    expect(r.clips[0].note).toHaveLength(MOTION_LIMITS.note);
    expect(r.places).toEqual([]); // only the Director takes settings, looks and a camera clip
    expect(r.styles).toEqual([]);
    expect(r.cameraClip).toBeUndefined();
    expect(r.soundtrack).toBeUndefined();
    expect(r.direction).toBe("Dance Video2\n\nslowly");
    expect(r).toMatchObject({ camera: "follow", frame: "auto", orientation: "clip", quality: "high", keepSound: true, join: true, seconds: 8, nativeSound: false });
    const d = cleanMotionRequest({ workflow: "director", places: ["med_p1", "med_p2", "med_p3", "med_p4"], styles: ["med_s"], cameraClip: { mediaId: "med_cam", start: 1.26, length: 5 }, clips: Array.from({ length: 12 }, (_, i) => ({ mediaId: `med_v${i}`, length: 2 })) });
    expect(d.places).toEqual(["med_p1", "med_p2", "med_p3"]);
    expect(d.cameraClip).toEqual({ mediaId: "med_cam", start: 1.3, length: 5 });
    expect(d.clips).toHaveLength(MOTION_LIMITS.clips.director);
  });

  it("writes the Director's brief with every reference cited by number", () => {
    const req = cleanMotionRequest({
      workflow: "director",
      characters: [{ mediaId: "med_mia", name: "Mia" }, { mediaId: "med_theo", name: "" }],
      clips: [
        { mediaId: "med_tango", start: 2, length: 6, character: 0, note: "leads the turn" },
        { mediaId: "med_spin", start: 0, length: 4, character: 1 },
      ],
      places: ["med_street"],
      styles: ["med_neon", "med_rain"],
      cameraClip: { mediaId: "med_drone", start: 1, length: 5 },
      soundtrack: "med_song",
      direction: "A slow tango in the rain.",
    });
    const b = directorBrief(req);
    expect(b.images).toEqual(["med_mia", "med_theo", "med_street", "med_neon", "med_rain"]);
    expect(b.videos.map((v) => v.mediaId)).toEqual(["med_tango", "med_spin", "med_drone"]);
    expect(b.videos[0]).toEqual({ mediaId: "med_tango", start: 2, length: 6 });
    expect(b.audio).toBeUndefined(); // the soundtrack goes under the shot unless Vueio makes the shot's own sound
    expect(b.prompt.startsWith("A slow tango in the rain.\n\n")).toBe(true);
    expect(b.prompt).toContain("[Image1] is Mia; [Image2] is Character 2.");
    expect(b.prompt).toContain("Setting: the scene takes place in [Image3].");
    expect(b.prompt).toContain("Look: match the colour grade, lighting and style of [Image4] and [Image5].");
    expect(b.prompt).toContain("Mia performs the movement from [Video1] (leads the turn). Character 2 performs the movement from [Video2].");
    expect(b.prompt).toContain("Camera: the camera moves the way it moves in [Video3].");
    expect(b.prompt).not.toMatch(/\[Audio1\]/);
    const withSound = directorBrief({ ...req, nativeSound: true, cameraClip: undefined, camera: "orbit", direction: "x".repeat(5000) });
    expect(withSound.audio).toBe("med_song");
    expect(withSound.prompt).toContain("Sound: [Audio1] is the soundtrack");
    expect(withSound.prompt).toContain("Camera: The camera slowly orbits around the subject.");
    expect(withSound.prompt.length).toBeLessThanOrEqual(4000);
    expect(withSound.prompt).toContain("[Image1] is Mia"); // the references always fit, however long the direction
    expect(withSound.prompt).toContain("One continuous cinematic shot.");
  });

  it("sends each cloud engine exactly the inputs its model takes", () => {
    const pro = proInput({ image: "https://x/i.jpg", video: "https://x/v.mp4", prompt: "p".repeat(3000), quality: "high", keepSound: true, orientation: "picture" });
    expect(Object.keys(pro).sort()).toEqual(["character_orientation", "image", "keep_original_sound", "mode", "prompt", "video"]);
    expect(pro).toMatchObject({ mode: "pro", keep_original_sound: true, character_orientation: "image" });
    expect(pro.prompt).toHaveLength(2500);
    expect(proInput({ image: "i", video: "v", prompt: "", quality: "standard", keepSound: false, orientation: "clip" })).toMatchObject({ mode: "std", keep_original_sound: false, character_orientation: "video" });
    const swap = animateInput({ image: "i", video: "v", quality: "high", keepSound: true, swap: true });
    expect(swap).toEqual({ character_image: "i", video: "v", resolution: "720", merge_audio: true, go_fast: false });
    const anim = animateInput({ image: "i", video: "v", quality: "standard", keepSound: false, swap: false });
    expect(anim).toEqual({ character_image: "i", video: "v", resolution: "480", merge_audio: false, go_fast: true, frames_per_second: 24 });
  });

  it("words each transfer for its engine", () => {
    const req = transfer({ direction: "On a rooftop at dusk.", camera: "push-in", clips: [{ mediaId: "med_a", length: 4, character: 0, note: "big smile" }] });
    const onEngine = transferPrompt(req, req.clips[0], "engine");
    expect(onEngine.startsWith("The character from the reference picture performs the movement from the clip")).toBe(true);
    expect(onEngine).toContain("On a rooftop at dusk. big smile");
    expect(onEngine).not.toContain("pushes in"); // Vueio Engine follows the clip's own camera
    const onPro = transferPrompt(req, req.clips[0], "pro");
    expect(onPro).toBe("On a rooftop at dusk. big smile The camera slowly and smoothly pushes in toward the subject. The character keeps the same face, hair, body and clothes as in the picture.");
  });

  it("keeps Vueio Engine's clip length in step with the engine", async () => {
    const { ENGINE_CLIP_SECONDS } = await import("@/lib/own-video");
    expect(ENGINE_SECONDS).toBe(ENGINE_CLIP_SECONDS);
  });

  it("never names an AI vendor to members", () => {
    expect(readFileSync("src/components/motion-workspace.tsx", "utf8")).not.toMatch(VENDORS);
    for (const label of Object.values(ENGINE_LABEL)) expect(label).not.toMatch(VENDORS);
    const ownDirector = planMotion(transfer({ workflow: "director", characters: [], styles: ["med_s"], nativeSound: true, cameraClip: { mediaId: "med_c", length: 1 } }, 9, 20), GPU);
    const problems = [
      ...planMotion(transfer({ workflow: "swap" }, 7, 40), GPU).problems,
      ...ownDirector.problems,
      ...ownDirector.notes,
      ...planMotion(transfer({ workflow: "swap" }, 7, 40), NONE).problems,
      ...planMotion(transfer({ engine: "engine" }, 1, 9), CLOUD).problems,
    ];
    expect(problems.length).toBeGreaterThan(4);
    for (const p of problems) expect(p).not.toMatch(VENDORS);
    expect(motionTitle(transfer({}, 2))).toBe("Motion Studio: motion transfer, 2 clips");
    // Member-facing lines on the server: errors and progress messages (console lines are for the owner).
    const server = readFileSync("src/lib/motion-studio.ts", "utf8").split("\n");
    const facing = server.filter((l) => /MediaGenError\(|say\(|^const (NOT_ON|BLOCKED) =|message = /.test(l) && !/console\./.test(l));
    expect(facing.length).toBeGreaterThan(8);
    for (const l of facing) expect(l).not.toMatch(VENDORS);
  });
});

describe("Motion Studio's Motion Fast", () => {
  it("films motion transfers on Auto when only Azure is connected, after Motion Pro", () => {
    expect(engineOf({ workflow: "transfer", engine: "auto" }, FAST)).toBe("fast");
    expect(engineOf({ workflow: "transfer", engine: "auto" }, { ...BOTH, fast: true })).toBe("pro");
    expect(engineOf({ workflow: "transfer", engine: "auto" }, { ...GPU, fast: true })).toBe("fast");
    expect(engineOf({ workflow: "transfer", engine: "engine" }, { ...GPU, fast: true })).toBe("engine");
    expect(engineOf({ workflow: "transfer", engine: "auto" }, GPU)).toBe("engine");
    expect(cleanMotionRequest({ engine: "fast" }).engine).toBe("fast");
  });

  it("prices and limits its clips, and says when it isn't on", () => {
    const req = transfer({ engine: "fast", quality: "standard" }, 2, 4.2);
    expect(planMotion(req, FAST)).toMatchObject({ engine: "fast", credits: 2 * 5 * MOTION_RATES.fast.standard, problems: [] });
    expect(planMotion(transfer({ engine: "fast" }, 1, 3), FAST).credits).toBe(3 * MOTION_RATES.fast.high);
    expect(clipBounds("fast", "clip")).toEqual({ min: 2, max: FAST_SECONDS });
    expect(planMotion(transfer({ engine: "fast" }, 1, FAST_SECONDS + 2), FAST).problems).toEqual([`Clip 1 is ${FAST_SECONDS + 2} s; Vueio Motion Fast films up to ${FAST_SECONDS} s a clip. Trim it.`]);
    expect(planMotion(transfer({ engine: "fast" }), GPU).problems[0]).toBe("Vueio Motion Fast isn't switched on yet. The admin turns it on in Admin → App settings → Integrations.");
    // At least the margin Vueio keeps on every cloud engine.
    expect(MOTION_RATES.fast.standard).toBeGreaterThanOrEqual(MOTION_RATES.pro.standard);
  });

  it("words each shot for the reference picture and clip, with the camera and the person's direction", () => {
    const req = transfer({ engine: "fast", camera: "push-in", direction: "On a neon street at night" });
    const p = transferPrompt(req, req.clips[0], "fast");
    expect(p.startsWith("The character from reference image 1 performs the movement from reference video 1")).toBe(true);
    expect(p).toContain("slowly and smoothly pushes in");
    expect(p).toContain("On a neon street at night");
    expect(transferPrompt(transfer({ engine: "fast" }), transfer().clips[0], "fast")).toContain("The framing and camera follow reference video 1.");
  });

  it("sends Azure exactly the request its model takes", async () => {
    const { minimaxRequest, minimaxBase, minimaxSeconds } = await import("@/lib/azure-minimax");
    expect(minimaxBase("https://vueio-ai-9193.cognitiveservices.azure.com/")).toBe("https://vueio-ai-9193.services.ai.azure.com/providers/falai/v1/minimax/h3-max");
    expect(minimaxBase("https://gateway.azure-api.net/ai")).toBeNull();
    expect([minimaxSeconds(0.5), minimaxSeconds(4.24), minimaxSeconds(40)]).toEqual([2, 4.2, 15]);
    const body = minimaxRequest("minimax-h3-max", { prompt: "x".repeat(3000), image: Buffer.from("jpg"), video: Buffer.from("mp4"), seconds: 4.2, resolution: "768P", aspect: "9:16" });
    expect(body).toEqual({
      model: "minimax-h3-max",
      prompt: "x".repeat(2500),
      prompt_expansion_mode: "disabled",
      reference_image_urls: [`data:image/jpeg;base64,${Buffer.from("jpg").toString("base64")}`],
      reference_video_urls: [`data:video/mp4;base64,${Buffer.from("mp4").toString("base64")}`],
      duration: 4.2,
      resolution: "768P",
      aspect_ratio: "9:16",
    });
  });
});

describe("Motion Studio availability", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.VIDEO_ENGINE_GPU_URL;
    delete process.env.VIDEO_ENGINE_GPU_TOKEN;
  });

  it("films Character swap and Director on Vueio Engine only when the engine says it can", async () => {
    const { resetEngineCapabilities } = await import("@/lib/own-video");
    const { motionAvailability } = await import("@/lib/motion-studio");
    process.env.VIDEO_ENGINE_GPU_URL = "https://gpu.example";
    process.env.VIDEO_ENGINE_GPU_TOKEN = "gpu-token-1234567890";
    const cases: [string[], typeof NONE][] = [
      [["pictures", "clips", "video-edits"], OLD_GPU], // an engine from before the swap task
      [["pictures", "clips", "video-edits", "video-swap"], GPU],
      [["pictures", "upscale", "remove-bg"], NONE], // a pictures-only engine edits no video
    ];
    for (const [capabilities, want] of cases) {
      resetEngineCapabilities();
      vi.stubGlobal("fetch", vi.fn(async (u: string) => (String(u).endsWith("/v1/info") ? Response.json({ profile: "full", capabilities }) : new Response("{}", { status: 404 }))));
      expect(await motionAvailability()).toEqual({ ...want, fast: false }); // no Azure Foundry resource in tests
    }
  });
});

// ---------- The whole run, on fake engines (no paid calls) ----------

const hasFfmpeg = (() => {
  try {
    execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();
const ff = (...a: string[]) => execFileSync("ffmpeg", ["-v", "error", "-y", ...a]);
const probe = (f: string, what: string, extra: string[] = []) => execFileSync("ffprobe", ["-v", "error", ...extra, "-show_entries", what, "-of", "csv=p=0", f]).toString().trim();
/** Mean loudness of a file's sound in dB (about -91 for silence). */
const meanVolume = (f: string) => {
  const r = spawnSync("ffmpeg", ["-hide_banner", "-i", f, "-map", "0:a:0", "-af", "volumedetect", "-f", "null", "-"], { encoding: "utf8" });
  return Number(/mean_volume: (-?[\d.]+) dB/.exec(r.stderr ?? "")?.[1] ?? -99);
};
const fileOf = (user: string, m: { storagePath: string }) => path.join(dir, "uploads", user, m.storagePath.split("/")[1]);

function media() {
  const at = (n: string) => path.join(dir, n);
  ff("-f", "lavfi", "-i", "color=c=0x3366aa:s=360x640", "-frames:v", "1", at("hero.png"));
  ff("-f", "lavfi", "-i", "testsrc=s=320x180:r=24:d=4", "-f", "lavfi", "-i", "sine=f=300:d=4", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", at("dance.mp4"));
  ff("-f", "lavfi", "-i", "testsrc=s=180x320:r=24:d=6", "-f", "lavfi", "-i", "sine=f=500:d=6", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", at("spin.mp4"));
  // What a cloud engine sends back (2 s with sound), and what Vueio's engine sends back (5 s, 832×480, no sound).
  ff("-f", "lavfi", "-i", "testsrc2=s=320x180:r=30:d=2", "-f", "lavfi", "-i", "sine=f=440:d=2", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", at("cloud.mp4"));
  ff("-f", "lavfi", "-i", "testsrc2=s=832x480:r=16:d=5", "-pix_fmt", "yuv420p", at("engine.mp4"));
  ff("-f", "lavfi", "-i", "sine=f=220:d=10", "-ac", "2", "-ar", "48000", at("song.wav"));
  const read = (n: string) => readFileSync(at(n));
  return { png: read("hero.png"), dance: read("dance.mp4"), spin: read("spin.mp4"), cloud: read("cloud.mp4"), engine: read("engine.mp4"), song: read("song.wav") };
}

describe.skipIf(!hasFfmpeg)("Motion Studio runs", () => {
  it("films each clip on Motion Pro, gives back the credits of a clip that fails, and lays the soundtrack under the cut", { timeout: 240_000 }, async () => {
    const m = media();
    const { asUser } = await import("@/lib/db");
    const { storeFile } = await import("@/lib/media");
    const { MediaGenError } = await import("@/lib/gemini-media");
    const { runMotion, checkMotionMedia, MOTION_MODELS } = await import("@/lib/motion-studio");
    const user = "usr_motion1";
    await asUser(user, async () => {
      const hero = await storeFile(user, { name: "hero.png", type: "image/png", bytes: m.png });
      const dance = await storeFile(user, { name: "Dance Move.mp4", type: "video/mp4", bytes: m.dance });
      const spin = await storeFile(user, { name: "spin.mp4", type: "video/mp4", bytes: m.spin }, { mature: true });
      const song = await storeFile(user, { name: "song.wav", type: "audio/wav", bytes: m.song });
      const req = cleanMotionRequest({
        workflow: "transfer",
        engine: "pro",
        characters: [{ mediaId: hero.id, name: "Mia" }],
        clips: [{ mediaId: dance.id, start: 0, length: 4, character: 0 }, { mediaId: spin.id, start: 1, length: 5, character: 0 }],
        soundtrack: song.id,
        direction: "On a rooftop at dusk",
      });
      await expect(checkMotionMedia({ ...req, characters: [{ mediaId: dance.id, name: "" }] })).rejects.toThrow("Choose a picture for each character from your Media Library.");
      await checkMotionMedia(req);
      const plan = planMotion(req, CLOUD);
      expect(plan.credits).toBe(4 * 12 + 5 * 12);

      const sent: { model: string; input: Record<string, unknown> }[] = [];
      const uploads: string[] = [];
      const refunds: number[] = [];
      const steps: string[] = [];
      const r = await runMotion(user, req, {
        say: (s) => steps.push(s),
        refund: async (n) => void refunds.push(n),
        avail: CLOUD,
        deps: {
          upload: async (_bytes, mime, name) => {
            uploads.push(`${mime} ${name}`);
            return `https://files.example/${name}`;
          },
          predict: async (model, input) => {
            sent.push({ model, input });
            if (String(input.video).endsWith("motion-2.mp4")) throw new MediaGenError("The content filter declined this shot. Try a different picture or clip, or reword the direction.", "blocked");
            return m.cloud;
          },
        },
      });

      expect(sent).toHaveLength(2);
      for (const s of sent) {
        expect(s.model).toBe(MOTION_MODELS.pro);
        expect(s.input).toMatchObject({ mode: "pro", keep_original_sound: true, character_orientation: "video" });
        expect(String(s.input.prompt)).toContain("On a rooftop at dusk");
      }
      expect(uploads).toEqual(expect.arrayContaining(["image/jpeg character-1.jpg", "video/mp4 motion-1.mp4", "video/mp4 motion-2.mp4"]));
      expect(r.saved.map((x) => x.name)).toEqual(["motion-transfer-1-dance-move.mp4", "motion-cut-on-a-rooftop-at-dusk.mp4"]);
      expect(r.failed).toEqual(["Clip 2: The content filter declined this shot. Try a different picture or clip, or reword the direction."]);
      expect(r.message).toMatch(/^Saved 2 videos to your Media Library\. Not made: Clip 2: .* Credits for clips that weren't filmed came back\.$/);
      expect(steps).toContain("Laying the soundtrack under the shot…");
      // Clip 2's credits all came back; clip 1 came out shorter than its 4 s, so the difference came back too.
      const clip = fileOf(user, r.saved[0]);
      const filmed = Number(probe(clip, "format=duration"));
      expect(filmed).toBeLessThan(3);
      expect(refunds).toContain(60);
      expect(refunds.reduce((s, n) => s + n, 0)).toBe(plan.credits - creditsFor("pro", "high", Math.min(4, filmed)));
      // A Mature (18+) reference makes every result Mature.
      expect(r.saved.every((x) => x.mature === true)).toBe(true);
      // Each shot is framed in HD with sound; the cut plays the soundtrack, levelled.
      expect(probe(clip, "stream=width,height", ["-select_streams", "v:0"])).toBe("1920,1080");
      expect(probe(clip, "stream=codec_type").split("\n")).toEqual(["video", "audio"]);
      const cut = fileOf(user, r.saved[1]);
      expect(Number(probe(cut, "format=duration"))).toBeCloseTo(filmed, 0);
      expect(probe(cut, "stream=width,height", ["-select_streams", "v:0"])).toBe("1920,1080");
      expect(meanVolume(cut)).toBeGreaterThan(-30);
    });
  });

  it("films on Vueio Engine when only the GPU is on, keeping the clip's own sound", { timeout: 180_000 }, async () => {
    const m = media();
    const { asUser } = await import("@/lib/db");
    const { storeFile } = await import("@/lib/media");
    const { runMotion } = await import("@/lib/motion-studio");
    const user = "usr_motion2";
    await asUser(user, async () => {
      const hero = await storeFile(user, { name: "hero.png", type: "image/png", bytes: m.png });
      const dance = await storeFile(user, { name: "dance.mp4", type: "video/mp4", bytes: m.dance });
      const req = cleanMotionRequest({ workflow: "transfer", characters: [{ mediaId: hero.id }], clips: [{ mediaId: dance.id, start: 0.5, length: 3.5, character: 0 }], frame: "9:16" });
      expect(planMotion(req, GPU)).toMatchObject({ engine: "engine", credits: 4 * CREDIT_COST.editSecond, problems: [] });
      const edits: { task: string; seconds?: number; aspect: string; prompt: string; mime?: string }[] = [];
      const refunds: number[] = [];
      const r = await runMotion(user, req, {
        say: () => {},
        refund: async (n) => void refunds.push(n),
        avail: GPU,
        deps: {
          edit: async (o) => {
            edits.push({ task: o.task, seconds: o.seconds, aspect: o.aspect, prompt: o.prompt, mime: o.image?.mime });
            return m.engine;
          },
          predict: async () => {
            throw new Error("the cloud must not be called");
          },
        },
      });
      expect(edits).toHaveLength(1);
      expect(edits[0]).toMatchObject({ task: "motion", aspect: "9:16", mime: "image/png" });
      expect(edits[0].seconds).toBeCloseTo(3.5, 1);
      expect(edits[0].prompt.startsWith("The character from the reference picture performs the movement from the clip")).toBe(true);
      expect(refunds).toEqual([]);
      expect(r.saved).toHaveLength(1); // one clip and no soundtrack: nothing to cut together
      expect(r.saved[0].name).toBe("motion-transfer-1-dance.mp4");
      expect(r.saved[0].mature).toBeUndefined();
      const f = fileOf(user, r.saved[0]);
      expect(probe(f, "stream=width,height", ["-select_streams", "v:0"])).toBe("1080,1920");
      expect(meanVolume(f)).toBeGreaterThan(-40); // the clip's own tone, not silence
    });
  });

  it("films on Motion Fast when only Azure is connected, keeping the clip's own sound", { timeout: 180_000 }, async () => {
    const m = media();
    const { asUser } = await import("@/lib/db");
    const { storeFile } = await import("@/lib/media");
    const { runMotion } = await import("@/lib/motion-studio");
    const user = "usr_motion_fast";
    await asUser(user, async () => {
      const hero = await storeFile(user, { name: "hero.png", type: "image/png", bytes: m.png });
      const dance = await storeFile(user, { name: "dance.mp4", type: "video/mp4", bytes: m.dance });
      const req = cleanMotionRequest({ workflow: "transfer", quality: "standard", characters: [{ mediaId: hero.id }], clips: [{ mediaId: dance.id, start: 0.5, length: 3.5, character: 0 }], frame: "9:16" });
      expect(planMotion(req, FAST)).toMatchObject({ engine: "fast", credits: 4 * MOTION_RATES.fast.standard, problems: [] });
      const shots: { seconds: number; resolution: string; aspect: string; prompt: string; jpeg: boolean; mp4: boolean }[] = [];
      const r = await runMotion(user, req, {
        say: () => {},
        refund: async () => {},
        avail: FAST,
        deps: {
          fast: async (o) => {
            shots.push({ seconds: o.seconds, resolution: o.resolution, aspect: o.aspect, prompt: o.prompt, jpeg: o.image.subarray(0, 2).equals(Buffer.from([0xff, 0xd8])), mp4: o.video.subarray(4, 8).toString() === "ftyp" });
            return m.cloud;
          },
          edit: async () => {
            throw new Error("the GPU engine must not be called");
          },
          predict: async () => {
            throw new Error("the cloud must not be called");
          },
        },
      });
      expect(shots).toHaveLength(1);
      expect(shots[0]).toMatchObject({ resolution: "768P", aspect: "9:16", jpeg: true, mp4: true });
      expect(shots[0].seconds).toBeCloseTo(3.5, 1);
      expect(shots[0].prompt.startsWith("The character from reference image 1")).toBe(true);
      expect(r.saved.map((x) => x.name)).toEqual(["motion-transfer-1-dance.mp4"]);
      const f = fileOf(user, r.saved[0]);
      expect(probe(f, "stream=width,height", ["-select_streams", "v:0"])).toBe("1080,1920");
      expect(meanVolume(f)).toBeGreaterThan(-40); // the clip's own tone
    });
  });

  it("films one Director shot from every reference and lays the soundtrack under it", { timeout: 180_000 }, async () => {
    const m = media();
    const { asUser } = await import("@/lib/db");
    const { storeFile } = await import("@/lib/media");
    const { runMotion } = await import("@/lib/motion-studio");
    const user = "usr_motion3";
    await asUser(user, async () => {
      const hero = await storeFile(user, { name: "hero.png", type: "image/png", bytes: m.png });
      const street = await storeFile(user, { name: "street.png", type: "image/png", bytes: m.png });
      const dance = await storeFile(user, { name: "dance.mp4", type: "video/mp4", bytes: m.dance });
      const drone = await storeFile(user, { name: "drone.mp4", type: "video/mp4", bytes: m.spin });
      const song = await storeFile(user, { name: "song.wav", type: "audio/wav", bytes: m.song });
      const req = cleanMotionRequest({
        workflow: "director",
        characters: [{ mediaId: hero.id, name: "Mia" }],
        clips: [{ mediaId: dance.id, start: 0, length: 3, character: 0, note: "spins" }],
        places: [street.id],
        cameraClip: { mediaId: drone.id, start: 0, length: 4 },
        soundtrack: song.id,
        seconds: 6,
        direction: "Mia dances in the rain",
      });
      expect(planMotion(req, CLOUD)).toMatchObject({ engine: "director", credits: 6 * CREDIT_COST.seedanceSecond, problems: [] });
      const seen: { got?: { prompt: string; images: number; videos: string[]; audios: number; seconds: number; aspect: string; audio: boolean } } = {};
      const r = await runMotion(user, req, {
        say: () => {},
        refund: async () => {},
        avail: CLOUD,
        deps: {
          director: async (o) => {
            seen.got = { prompt: o.prompt, images: o.images?.length ?? 0, videos: (o.videos ?? []).map((v) => `${v.mime} ${v.name}`), audios: o.audios?.length ?? 0, seconds: o.seconds, aspect: o.aspect, audio: o.audio };
            return m.cloud;
          },
        },
      });
      expect(seen.got).toMatchObject({ images: 2, videos: ["video/mp4 video-1.mp4", "video/mp4 video-2.mp4"], audios: 0, seconds: 6, aspect: "adaptive", audio: false });
      const prompt = seen.got?.prompt ?? "";
      expect(prompt).toContain("[Image1] is Mia");
      expect(prompt).toContain("Setting: the scene takes place in [Image2].");
      expect(prompt).toContain("Mia performs the movement from [Video1] (spins).");
      expect(prompt).toContain("Camera: the camera moves the way it moves in [Video2].");
      expect(r.saved.map((x) => x.name)).toEqual(["motion-director-mia-dances-in-the-rain.mp4"]);
      const f = fileOf(user, r.saved[0]);
      expect(probe(f, "stream=codec_type").split("\n")).toEqual(["video", "audio"]);
      expect(meanVolume(f)).toBeGreaterThan(-30);
    });
  });

  it("films Character swap and a Director shot on Vueio Engine, with no cloud calls", { timeout: 240_000 }, async () => {
    const m = media();
    const { asUser } = await import("@/lib/db");
    const { storeFile } = await import("@/lib/media");
    const { runMotion } = await import("@/lib/motion-studio");
    const noCloud = async (): Promise<never> => {
      throw new Error("the cloud must not be called");
    };
    const user = "usr_motion4";
    await asUser(user, async () => {
      const mia = await storeFile(user, { name: "mia.png", type: "image/png", bytes: m.png });
      const theo = await storeFile(user, { name: "theo.png", type: "image/png", bytes: m.png });
      const street = await storeFile(user, { name: "street.png", type: "image/png", bytes: m.png });
      const dance = await storeFile(user, { name: "dance.mp4", type: "video/mp4", bytes: m.dance });
      const spin = await storeFile(user, { name: "spin.mp4", type: "video/mp4", bytes: m.spin });
      const song = await storeFile(user, { name: "song.wav", type: "audio/wav", bytes: m.song });
      type Sent = { task: string; seconds?: number; aspect: string; prompt: string; image?: string; images: string[] };
      const sent = (o: { task: string; seconds?: number; aspect: string; prompt: string; image?: { mime: string }; images?: { mime: string }[] }): Sent => ({
        task: o.task,
        seconds: o.seconds,
        aspect: o.aspect,
        prompt: o.prompt,
        image: o.image?.mime,
        images: (o.images ?? []).map((x) => x.mime),
      });

      // Character swap with the cloud off: each clip's person becomes the chosen character, one engine job at a time.
      const swapReq = cleanMotionRequest({
        workflow: "swap",
        characters: [{ mediaId: mia.id, name: "Mia" }, { mediaId: theo.id, name: "Theo" }],
        clips: [{ mediaId: dance.id, start: 0, length: 3, character: 0, note: "keeps the hat on" }, { mediaId: spin.id, start: 1, length: 4, character: 1 }],
        direction: "Warm evening light",
      });
      expect(planMotion(swapReq, GPU)).toMatchObject({ engine: "engine", credits: 7 * CREDIT_COST.editSecond, problems: [] });
      const swaps: Sent[] = [];
      const swapRefunds: number[] = [];
      const r = await runMotion(user, swapReq, {
        say: () => {},
        refund: async (n) => void swapRefunds.push(n),
        avail: GPU,
        deps: {
          edit: async (o) => {
            swaps.push(sent(o));
            return m.engine;
          },
          predict: noCloud,
          director: noCloud,
        },
      });
      expect(swaps.map((x) => [x.task, x.aspect, x.image, x.images.length])).toEqual([
        ["swap", "16:9", "image/png", 0],
        ["swap", "9:16", "image/png", 0],
      ]);
      expect(swaps[0].seconds).toBeCloseTo(3, 1);
      expect(swaps[1].seconds).toBeCloseTo(4, 1);
      expect(swaps[0].prompt.startsWith("The person in the clip becomes the character from the reference picture")).toBe(true);
      expect(swaps[0].prompt).toContain("Warm evening light keeps the hat on");
      expect(swapRefunds).toEqual([]);
      expect(r.saved.map((x) => x.name)).toEqual(["motion-swap-1-dance.mp4", "motion-swap-2-spin.mp4", "motion-cut-warm-evening-light.mp4"]);
      expect(meanVolume(fileOf(user, r.saved[0]))).toBeGreaterThan(-40); // the clip's own sound stays

      // A Director shot on Vueio Engine, picked while the cloud is on: the first clip, Theo first, then Mia and the street.
      const dirReq = cleanMotionRequest({
        workflow: "director",
        engine: "engine",
        characters: [{ mediaId: mia.id, name: "Mia" }, { mediaId: theo.id, name: "Theo" }],
        clips: [{ mediaId: spin.id, start: 0.5, length: 4.5, character: 1, note: "spins" }, { mediaId: dance.id, start: 0, length: 3, character: 0 }],
        places: [street.id],
        soundtrack: song.id,
        seconds: 12,
        direction: "Theo dances in the rain",
      });
      const plan = planMotion(dirReq, BOTH);
      expect(plan).toMatchObject({ engine: "engine", seconds: 4.5, credits: 5 * CREDIT_COST.editSecond, problems: [] });
      const shots: Sent[] = [];
      const refunds: number[] = [];
      const d = await runMotion(user, dirReq, {
        say: () => {},
        refund: async (n) => void refunds.push(n),
        avail: BOTH,
        deps: {
          // The engine sends back 2 s, shorter than the 4.5 s asked for: the difference comes back.
          edit: async (o) => {
            shots.push(sent(o));
            return m.cloud;
          },
          predict: noCloud,
          director: noCloud,
        },
      });
      expect(shots).toHaveLength(1);
      expect(shots[0]).toMatchObject({ task: "motion", aspect: "9:16", image: "image/jpeg", images: ["image/jpeg", "image/jpeg"] });
      expect(shots[0].seconds).toBeCloseTo(4.5, 1);
      expect(shots[0].prompt).toBe(
        "Theo dances in the rain Theo and Mia look exactly as in the reference pictures: the same face, hair, body and clothes. The scene takes place in the setting from the reference picture. Theo performs the movement from the clip (spins). One continuous cinematic shot.",
      );
      expect(refunds).toEqual([plan.credits - 2 * CREDIT_COST.editSecond]);
      expect(d.saved.map((x) => x.name)).toEqual(["motion-director-theo-dances-in-the-rain.mp4"]);
      const f = fileOf(user, d.saved[0]);
      expect(Number(probe(f, "format=duration"))).toBeCloseTo(2, 0);
      expect(probe(f, "stream=codec_type").split("\n")).toEqual(["video", "audio"]);
      expect(meanVolume(f)).toBeGreaterThan(-30); // the soundtrack under the shot
    });
  });
});
