import { CREDIT_COST } from "./plans";

/**
 * Motion Studio's plan: the reference slots, what each engine can film, the price and the words sent with every
 * shot. Shared by the page and the server, so the price on the button is the price charged. Pure (no files, no
 * network), safe in the browser.
 *
 * Three workflows:
 * - transfer: a character from a picture performs the motion of a clip. One shot per clip, cut together in order.
 * - swap: the clip keeps its scene, camera and motion; the person in it becomes the character.
 * - director: one new shot from many references at once: characters, motion clips, settings, a look, a camera
 *   clip and a soundtrack, each cited by number in the brief.
 */

export type MotionWorkflow = "transfer" | "swap" | "director";
/** Who films a motion transfer. */
export type TransferEngine = "pro" | "animate" | "engine" | "fast";
export type MotionEngineId = TransferEngine | "swap" | "director";
export type MotionFrame = "auto" | "9:16" | "16:9" | "1:1";
export type CameraMove = "follow" | "static" | "push-in" | "pull-out" | "pan-left" | "pan-right" | "orbit" | "crane-up" | "handheld";
export type MotionQuality = "standard" | "high";
/** Which way the character faces: as in their picture, or as the person in the clip does. */
export type Orientation = "picture" | "clip";

export interface CharacterSlot {
  mediaId: string;
  name: string;
}
export interface TrimmedClip {
  mediaId: string;
  /** Where the part to use starts, in seconds. */
  start: number;
  /** How long the part is, in seconds. */
  length: number;
}
export interface ClipSlot extends TrimmedClip {
  /** Index into `characters`: who performs this clip's motion. */
  character: number;
  /** A short direction for this shot only. */
  note: string;
}

export interface MotionRequest {
  workflow: MotionWorkflow;
  /**
   * Who films it. Transfer: "auto" picks the best engine that's switched on. Swap and Director: "engine" films on
   * Vueio Engine; anything else uses the cloud Swap or Director when it's on, else Vueio Engine.
   */
  engine: TransferEngine | "auto";
  characters: CharacterSlot[];
  clips: ClipSlot[];
  /** Director: pictures of the setting. */
  places: string[];
  /** Director: pictures whose colour, light and style the shot should match. */
  styles: string[];
  /** Director: a clip whose camera movement the shot copies. */
  cameraClip?: TrimmedClip;
  camera: CameraMove;
  /** An audio file from the Media Library that plays under the finished video. */
  soundtrack?: string;
  /** What the scene should look like, in the person's words. */
  direction: string;
  orientation: Orientation;
  quality: MotionQuality;
  /** Keep the clips' own sound. */
  keepSound: boolean;
  frame: MotionFrame;
  /** Transfer and swap with several clips: also cut the shots together into one video, in slot order. */
  join: boolean;
  /** Director: how long the new shot is. */
  seconds: number;
  /** Director: Vueio makes the shot's own sound (effects, ambience, music). */
  nativeSound: boolean;
}

export interface MotionAvailability {
  /** Vueio's own GPU engine can edit video: motion transfers of up to 5 seconds. */
  engine: boolean;
  /** It can also film Character swap and Director shots (an engine updated with the swap task and extra pictures). */
  engineSwap: boolean;
  /** The cloud motion engines (Motion Pro, Animate, Swap and Director) are switched on. */
  cloud: boolean;
  /** Motion Fast (MiniMax H3 on the owner's Azure Foundry) is connected: motion transfers with no GPU of Vueio's own. */
  fast?: boolean;
}

/** Longest motion clip Motion Fast follows in one shot (it films up to 15 s; its reference clips were tested at 4–10 s). */
export const FAST_SECONDS = 10;

/** Seconds of a clip Vueio's own engine changes in one pass: ENGINE_CLIP_SECONDS in own-video.ts (a test keeps them equal). */
export const ENGINE_SECONDS = 5;

export const MOTION_LIMITS = {
  characters: 4,
  clips: { transfer: 6, swap: 6, director: 9 } as Record<MotionWorkflow, number>,
  places: 3,
  styles: 3,
  /** Director: all reference clips together (motion clips plus the camera clip). */
  directorReferenceSeconds: 30,
  directorSeconds: { min: 4, max: 30 },
  direction: 1500,
  note: 200,
  name: 40,
} as const;

/** Customer-facing names: Vueio's own, never the model's. */
export const ENGINE_LABEL: Record<MotionEngineId, string> = {
  pro: "Vueio Motion Pro",
  animate: "Vueio Animate",
  engine: "Vueio Engine",
  fast: "Vueio Motion Fast",
  swap: "Vueio Swap",
  director: "Vueio Director",
};

/** Shortest and longest clip each engine films, in seconds. */
export function clipBounds(engine: MotionEngineId, orientation: Orientation): { min: number; max: number } {
  switch (engine) {
    case "engine":
      return { min: 1, max: ENGINE_SECONDS };
    case "fast":
      return { min: 2, max: FAST_SECONDS };
    case "pro":
      // 3–30 s when the character follows the clip's orientation, up to 10 s when they face as in the picture.
      return { min: 3, max: orientation === "picture" ? 10 : 30 };
    default:
      return { min: 2, max: 30 };
  }
}

/**
 * Credits per started second of footage (1 credit is about 2¢ of cost, src/lib/plans.ts), each at least Veo's
 * margin (7 credits for $0.10 a second, so 1.4× the cost):
 * - engine: Vueio's own GPU (Wan 2.1 VACE), the price of the Video Tools' motion control (CREDIT_COST.editSecond).
 * - pro: Kling 3.0 Motion Control on Replicate. Replicate's model page shows no price (checked Dec 2026); fal, GMI
 *   Cloud and Hedra list the same model at 12.6¢ a second in standard (720p) and 16.8¢ in pro (1080p): 9 and 12 credits.
 * - animate and swap: Wan 2.2 Animate on Replicate (no price on its page either). fal lists it at 4¢ (480p) and 8¢
 *   (720p) a "video second" of 16 frames, so 7.5¢ and 15¢ for a second at 30 fps: 6 and 11 credits.
 * - fast: MiniMax H3 Max on the owner's Azure Foundry, at 768p (standard) and 1080p (high). Azure shows no price for
 *   it before the first bill (checked Dec 2026), so it's priced like Motion Pro: 9 and 12 credits. Compare with the
 *   Azure invoice (Cost Management) and adjust here.
 * - director: Seedance 2.5 at 720p, as the Film Engine charges for it (CREDIT_COST.seedanceSecond).
 * Compare the cloud rates with the first Replicate invoice and adjust them here.
 */
export const MOTION_RATES = {
  engine: CREDIT_COST.editSecond,
  pro: { standard: 9, high: 12 },
  animate: { standard: 6, high: 11 },
  fast: { standard: 9, high: 12 },
  director: CREDIT_COST.seedanceSecond,
} as const;

export function rateFor(engine: MotionEngineId, quality: MotionQuality): number {
  if (engine === "engine") return MOTION_RATES.engine;
  if (engine === "pro") return MOTION_RATES.pro[quality];
  if (engine === "fast") return MOTION_RATES.fast[quality];
  if (engine === "animate" || engine === "swap") return MOTION_RATES.animate[quality];
  return MOTION_RATES.director;
}

/** Credits for `seconds` of footage: per started second, at least one. */
export const creditsFor = (engine: MotionEngineId, quality: MotionQuality, seconds: number) => rateFor(engine, quality) * Math.max(1, Math.ceil(seconds - 0.001));

/**
 * The engine a request films on. Swap and Director run in the cloud when it's switched on, and on Vueio Engine when
 * it isn't (or when the person picks Vueio Engine), so every workflow works with only Vueio's own GPU. A motion
 * transfer on Auto takes Motion Pro, else Motion Fast (on Azure, ready in seconds, no GPU to wake), else Vueio Engine.
 */
export function engineOf(req: Pick<MotionRequest, "workflow" | "engine">, avail: MotionAvailability): MotionEngineId {
  if (req.workflow === "swap" || req.workflow === "director") return req.engine === "engine" || !avail.cloud ? "engine" : req.workflow;
  if (req.engine !== "auto") return req.engine;
  return avail.cloud ? "pro" : avail.fast ? "fast" : "engine";
}

/** Whether `engine` is switched on. */
export const engineOn = (engine: MotionEngineId, avail: MotionAvailability) => (engine === "engine" ? avail.engine : engine === "fast" ? !!avail.fast : avail.cloud);

/** Pictures a Director shot on Vueio Engine can follow at once (the characters first, then the settings). */
export const ENGINE_DIRECTOR_PICTURES = 3;

export interface MotionShot {
  clip: ClipSlot;
  seconds: number;
  credits: number;
}
export interface MotionPlan {
  engine: MotionEngineId;
  /** Transfer and swap: one shot per clip. The Director makes a single shot from all of them (no entries here). */
  shots: MotionShot[];
  /** Seconds of new footage. */
  seconds: number;
  credits: number;
  /** What has to change before it can start, in plain words. Empty when it's ready. */
  problems: string[];
  /** What this engine will leave out or do differently (it can still start). */
  notes: string[];
}

const fmt = (s: number) => (Math.round(s * 10) / 10).toString();

/** Checks a request against what its engine can do, and prices it. */
export function planMotion(req: MotionRequest, avail: MotionAvailability): MotionPlan {
  const engine = engineOf(req, avail);
  const label = ENGINE_LABEL[engine];
  const problems: string[] = [];
  if (!engineOn(engine, avail)) problems.push(`${label} isn't switched on yet. The admin turns it on in Admin → App settings → Integrations.`);
  else if (engine === "engine" && req.workflow !== "transfer" && !avail.engineSwap)
    problems.push(`${label} isn't switched on for ${req.workflow === "swap" ? "Character swap" : "Director shots"} yet. The admin turns it on by updating Vueio's engine.`);
  if (!req.characters.length) problems.push("Add a picture of who performs the motion.");
  if (req.characters.length > MOTION_LIMITS.characters) problems.push(`Up to ${MOTION_LIMITS.characters} characters.`);
  const maxClips = MOTION_LIMITS.clips[req.workflow];
  if (!req.clips.length) problems.push("Add at least one motion clip.");
  if (req.clips.length > maxClips) problems.push(`Up to ${maxClips} motion clips here.`);
  const { min, max } = clipBounds(engine, req.orientation);
  // A Director shot on Vueio Engine follows the first motion clip only (a note says so); the others aren't filmed.
  const ownDirector = req.workflow === "director" && engine === "engine";
  req.clips.forEach((c, i) => {
    if (!(c.character >= 0 && c.character < req.characters.length)) problems.push(`Clip ${i + 1}: choose who performs it.`);
    if (ownDirector && i > 0) return;
    if (c.length < min - 0.05) problems.push(`Clip ${i + 1} is ${fmt(c.length)} s; ${label} needs at least ${min} s.`);
    else if (c.length > max + 0.05) {
      const why = engine === "pro" && req.orientation === "picture" ? " while the character faces the way the picture does (follow the clip for up to 30 s)" : "";
      problems.push(`Clip ${i + 1} is ${fmt(c.length)} s; ${label} films up to ${max} s a clip${why}. Trim it.`);
    }
  });
  if (req.direction.length > MOTION_LIMITS.direction) problems.push(`Keep the direction under ${MOTION_LIMITS.direction} characters.`);
  if (ownDirector) {
    const notes: string[] = [];
    if (req.clips.length > 1) notes.push(`${label} follows the first motion clip only; the cloud Director uses all of them.`);
    if (req.cameraClip || req.camera !== "follow") notes.push(`${label} keeps the motion clip's own camera; camera moves and camera clips need the cloud Director.`);
    if (req.styles.length) notes.push(`${label} leaves out the look pictures; describe the look in the direction instead.`);
    if (req.characters.length + req.places.length > ENGINE_DIRECTOR_PICTURES) notes.push(`${label} follows ${ENGINE_DIRECTOR_PICTURES} pictures: the performer first, then the other characters, then the settings.`);
    if (req.nativeSound) notes.push(`${label} doesn't make sound of its own; ${req.soundtrack ? "your soundtrack plays under the shot" : req.keepSound ? "the shot keeps the motion clip's sound" : "the shot is silent"}.`);
    const seconds = req.clips.length ? Math.min(max, Math.max(0, req.clips[0].length)) : 0;
    // No clip yet: nothing to price (the length comes from the clip).
    return { engine, shots: [], seconds, credits: seconds > 0 ? creditsFor(engine, req.quality, seconds) : 0, problems, notes };
  }
  if (engine === "director") {
    const refs = req.clips.reduce((s, c) => s + c.length, 0) + (req.cameraClip?.length ?? 0);
    if (refs > MOTION_LIMITS.directorReferenceSeconds + 0.05) problems.push(`${label} takes up to ${MOTION_LIMITS.directorReferenceSeconds} s of reference clips in all (now ${fmt(refs)} s). Trim them.`);
    if (req.cameraClip && req.cameraClip.length < min - 0.05) problems.push(`The camera clip needs at least ${min} s.`);
    if (req.places.length > MOTION_LIMITS.places) problems.push(`Up to ${MOTION_LIMITS.places} setting pictures.`);
    if (req.styles.length > MOTION_LIMITS.styles) problems.push(`Up to ${MOTION_LIMITS.styles} look pictures.`);
    const { min: lo, max: hi } = MOTION_LIMITS.directorSeconds;
    if (req.seconds < lo || req.seconds > hi) problems.push(`The shot can be ${lo} to ${hi} seconds long.`);
    return { engine, shots: [], seconds: req.seconds, credits: creditsFor(engine, req.quality, req.seconds), problems, notes: [] };
  }
  const shots = req.clips.map((clip) => {
    const seconds = Math.min(max, Math.max(0, clip.length));
    return { clip, seconds, credits: creditsFor(engine, req.quality, seconds) };
  });
  return { engine, shots, seconds: shots.reduce((s, x) => s + x.seconds, 0), credits: shots.reduce((s, x) => s + x.credits, 0), problems, notes: [] };
}

// ---------- Cleaning what the page sends ----------

const WORKFLOWS: MotionWorkflow[] = ["transfer", "swap", "director"];
const ENGINES: (TransferEngine | "auto")[] = ["auto", "pro", "animate", "fast", "engine"];
const FRAMES: MotionFrame[] = ["auto", "9:16", "16:9", "1:1"];
export const CAMERA_MOVES: CameraMove[] = ["follow", "static", "push-in", "pull-out", "pan-left", "pan-right", "orbit", "crane-up", "handheld"];

const oneOf = <T extends string>(v: unknown, list: readonly T[], dflt: T): T => (list.includes(v as T) ? (v as T) : dflt);
const num = (v: unknown, lo: number, hi: number, dflt: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt;
};
const tenth = (n: number) => Math.round(n * 10) / 10;
/** A Media Library id ("med_…"), or "" for anything else. */
const mediaId = (v: unknown) => {
  const s = String(v ?? "").trim();
  return /^[A-Za-z0-9_-]{3,80}$/.test(s) ? s : "";
};
/** One line of plain text: no control characters, no brackets (they'd look like a reference number in the brief). */
const text = (v: unknown, max: number) =>
  String(v ?? "")
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/[[\]{}<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
/** The direction keeps line breaks; brackets go, so only Vueio cites references. */
const direction = (v: unknown) =>
  String(v ?? "")
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, " ")
    .replace(/[[\]{}<>]/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, MOTION_LIMITS.direction);
const list = (v: unknown) => (Array.isArray(v) ? v : []);

function trimmed(v: unknown): TrimmedClip | null {
  const o = (v ?? {}) as Record<string, unknown>;
  const id = mediaId(o.mediaId);
  if (!id) return null;
  return { mediaId: id, start: tenth(num(o.start, 0, 3600, 0)), length: tenth(num(o.length, 0, 120, 0)) };
}

/** Turns whatever the page (or an API caller) sent into a well-formed request. */
export function cleanMotionRequest(raw: unknown): MotionRequest {
  const b = (raw ?? {}) as Record<string, unknown>;
  const workflow = oneOf(b.workflow, WORKFLOWS, "transfer");
  const characters = list(b.characters)
    .map((c) => ({ mediaId: mediaId((c as Record<string, unknown>)?.mediaId), name: text((c as Record<string, unknown>)?.name, MOTION_LIMITS.name) }))
    .filter((c) => c.mediaId)
    .slice(0, MOTION_LIMITS.characters);
  const clips = list(b.clips)
    .map((c) => {
      const t = trimmed(c);
      const o = (c ?? {}) as Record<string, unknown>;
      return t ? { ...t, character: Math.round(num(o.character, -1, 99, 0)), note: text(o.note, MOTION_LIMITS.note) } : null;
    })
    .filter((c): c is ClipSlot => !!c)
    .slice(0, MOTION_LIMITS.clips[workflow]);
  const ids = (v: unknown, max: number) => list(v).map(mediaId).filter(Boolean).slice(0, max);
  return {
    workflow,
    engine: oneOf(b.engine, ENGINES, "auto"),
    characters,
    clips,
    places: workflow === "director" ? ids(b.places, MOTION_LIMITS.places) : [],
    styles: workflow === "director" ? ids(b.styles, MOTION_LIMITS.styles) : [],
    cameraClip: workflow === "director" ? (trimmed(b.cameraClip) ?? undefined) : undefined,
    camera: oneOf(b.camera, CAMERA_MOVES, "follow"),
    soundtrack: mediaId(b.soundtrack) || undefined,
    direction: direction(b.direction),
    orientation: oneOf(b.orientation, ["picture", "clip"] as const, "clip"),
    quality: oneOf(b.quality, ["standard", "high"] as const, "high"),
    keepSound: b.keepSound !== false,
    frame: oneOf(b.frame, FRAMES, "auto"),
    join: b.join !== false,
    seconds: Math.round(num(b.seconds, MOTION_LIMITS.directorSeconds.min, MOTION_LIMITS.directorSeconds.max, 8)),
    nativeSound: b.nativeSound === true,
  };
}

// ---------- The words sent with each shot ----------

export const CAMERA_LABEL: Record<CameraMove, string> = {
  follow: "As in the motion clips",
  static: "Locked off, no movement",
  "push-in": "Slow push in",
  "pull-out": "Slow pull out",
  "pan-left": "Pan left",
  "pan-right": "Pan right",
  orbit: "Orbit around the subject",
  "crane-up": "Crane up",
  handheld: "Handheld",
};
const CAMERA_TEXT: Record<CameraMove, string> = {
  follow: "",
  static: "The camera is locked off on a tripod, with no camera movement.",
  "push-in": "The camera slowly and smoothly pushes in toward the subject.",
  "pull-out": "The camera slowly and smoothly pulls out, revealing the surroundings.",
  "pan-left": "The camera pans smoothly to the left, following the action.",
  "pan-right": "The camera pans smoothly to the right, following the action.",
  orbit: "The camera slowly orbits around the subject.",
  "crane-up": "A crane shot that rises up and over the subject.",
  handheld: "Handheld camera with natural, subtle movement.",
};

export const characterName = (req: Pick<MotionRequest, "characters">, i: number) => req.characters[i]?.name || `Character ${i + 1}`;

/** The words for one motion transfer on Motion Pro, Motion Fast or Vueio's engine (Animate and Swap take no words). */
export function transferPrompt(req: MotionRequest, clip: ClipSlot, engine: MotionEngineId): string {
  if (engine === "fast")
    return [
      "The character from reference image 1 performs the movement from reference video 1: the same steps, arm moves, body rhythm and timing, beat for beat, with the same face, hair, body and clothes as in the image.",
      CAMERA_TEXT[req.camera] || "The framing and camera follow reference video 1.",
      req.direction,
      clip.note,
    ]
      .filter(Boolean)
      .join(" ")
      .slice(0, 2500);
  const parts =
    engine === "engine"
      ? ["The character from the reference picture performs the movement from the clip, with the same face, hair, body and clothes as in the picture.", req.direction, clip.note]
      : [req.direction, clip.note, CAMERA_TEXT[req.camera], "The character keeps the same face, hair, body and clothes as in the picture."];
  return parts
    .filter(Boolean)
    .join(" ")
    .slice(0, engine === "engine" ? 1500 : 2500);
}

const and = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

export interface DirectorBrief {
  /** Picture ids in the order the brief cites them: [Image1], [Image2]… */
  images: string[];
  /** Clips in the order the brief cites them: [Video1], [Video2]… */
  videos: TrimmedClip[];
  /** The soundtrack, sent as [Audio1] when Vueio makes the shot's own sound to it. */
  audio?: string;
  prompt: string;
}

/** The Director's production brief: every reference cited by number, the person's direction kept whole where it fits. */
export function directorBrief(req: MotionRequest): DirectorBrief {
  const images: string[] = [];
  const image = (id: string) => {
    images.push(id);
    return `[Image${images.length}]`;
  };
  const videos: TrimmedClip[] = [];
  const video = (c: TrimmedClip) => {
    videos.push({ mediaId: c.mediaId, start: c.start, length: c.length });
    return `[Video${videos.length}]`;
  };
  const lines: string[] = [];
  const cast = req.characters.map((c, i) => `${image(c.mediaId)} is ${characterName(req, i)}`);
  if (cast.length) lines.push(`Characters: ${cast.join("; ")}. Keep each character's face, hair, body and clothes exactly as in their picture.`);
  const places = req.places.map(image);
  if (places.length) lines.push(`Setting: the scene takes place in ${and(places)}.`);
  const styles = req.styles.map(image);
  if (styles.length) lines.push(`Look: match the colour grade, lighting and style of ${and(styles)}.`);
  const moves = req.clips.map((c) => `${characterName(req, c.character)} performs the movement from ${video(c)}${c.note ? ` (${c.note})` : ""}.`);
  if (moves.length) lines.push(`Motion: ${moves.join(" ")}`);
  if (req.cameraClip) lines.push(`Camera: the camera moves the way it moves in ${video(req.cameraClip)}.`);
  else if (CAMERA_TEXT[req.camera]) lines.push(`Camera: ${CAMERA_TEXT[req.camera]}`);
  const audio = req.soundtrack && req.nativeSound ? req.soundtrack : undefined;
  if (audio) lines.push("Sound: [Audio1] is the soundtrack; time the movement to its rhythm.");
  lines.push("One continuous cinematic shot. No on-screen text, captions or watermarks.");
  const refs = lines.join("\n");
  // The person's direction leads; the reference lines always fit in the model's 4,000 characters.
  const room = 4000 - refs.length - 2;
  const prompt = req.direction && room > 40 ? `${req.direction.slice(0, room)}\n\n${refs}` : refs;
  return { images, videos, audio, prompt: prompt.slice(0, 4000) };
}

/** The words for a character swap on Vueio Engine: the clip's person becomes the character; scene and motion stay. */
export function swapPrompt(req: MotionRequest, clip: ClipSlot): string {
  return [
    "The person in the clip becomes the character from the reference picture, with the same face, hair, body and clothes as in the picture, moving exactly as the person in the clip does. The scene, the lighting and the camera stay the same.",
    req.direction,
    clip.note,
  ]
    .filter(Boolean)
    .join(" ")
    .slice(0, 1500);
}

/**
 * A Director shot on Vueio Engine: it follows the first motion clip, with up to ENGINE_DIRECTOR_PICTURES reference
 * pictures (whoever performs the clip first, then the other characters, then the settings) and plain words (the
 * engine reads no [Image1] citations).
 */
export function engineDirectorBrief(req: MotionRequest): { pictures: string[]; prompt: string } {
  const first = req.clips[0];
  const lead = first && req.characters[first.character] ? first.character : 0;
  const order = [lead, ...req.characters.map((_, i) => i).filter((i) => i !== lead)].filter((i) => req.characters[i]);
  const cast = order.slice(0, ENGINE_DIRECTOR_PICTURES);
  const places = req.places.slice(0, Math.max(0, ENGINE_DIRECTOR_PICTURES - cast.length));
  const names = cast.map((i) => characterName(req, i));
  const lines = [
    req.direction,
    names.length ? `${and(names)} ${names.length > 1 ? "look" : "looks"} exactly as in the reference pictures: the same face, hair, body and clothes.` : "",
    places.length ? `The scene takes place in the setting from the reference picture${places.length > 1 ? "s" : ""}.` : "",
    names.length ? `${names[0]} performs the movement from the clip${first?.note ? ` (${first.note})` : ""}.` : "",
    "One continuous cinematic shot.",
  ];
  return { pictures: [...cast.map((i) => req.characters[i].mediaId), ...places], prompt: lines.filter(Boolean).join(" ").slice(0, 1500) };
}

// ---------- What each cloud engine is sent (pure, so tests pin it to the published schemas) ----------

/** Motion Pro: the picture's character performs the clip's motion. */
export function proInput(o: { image: string; video: string; prompt: string; quality: MotionQuality; keepSound: boolean; orientation: Orientation }) {
  return {
    image: o.image,
    video: o.video,
    prompt: o.prompt.slice(0, 2500),
    mode: o.quality === "high" ? "pro" : "std",
    keep_original_sound: o.keepSound,
    character_orientation: o.orientation === "picture" ? "image" : "video",
  };
}

/** Animate (the picture moves the way the clip does) and Swap (the clip's person becomes the picture's character). */
export function animateInput(o: { image: string; video: string; quality: MotionQuality; keepSound: boolean; swap: boolean }) {
  const resolution = o.quality === "high" ? "720" : "480";
  return o.swap
    ? { character_image: o.image, video: o.video, resolution, merge_audio: o.keepSound, go_fast: false }
    : { character_image: o.image, video: o.video, resolution, merge_audio: o.keepSound, go_fast: true, frames_per_second: 24 };
}

/** File names in the Media Library: "motion-…", so the page can list the latest ones. */
export const motionSlug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40) || "video";

export function motionTitle(req: Pick<MotionRequest, "workflow" | "clips">): string {
  const n = req.clips.length;
  const clips = `${n} clip${n === 1 ? "" : "s"}`;
  return req.workflow === "director" ? "Motion Studio: Director shot" : req.workflow === "swap" ? `Motion Studio: character swap, ${clips}` : `Motion Studio: motion transfer, ${clips}`;
}
