/**
 * VUE.io Showrunner: a basic prompt in, a whole production package out, in this order:
 *   1. Writers Room & Beat Sheet (title, logline, genre and tone, look, palette and light, pacing, beats of 3-6 s shots)
 *   2. Character & Location Bible (locked looks, props, demeanour, voices; places and their light; pronunciations)
 *   3. Script (scenes and shots: action, dialogue, voice-over, phonetic guide; titles and captions kept for post)
 *   4. Shot-by-Shot Video Prompts (standalone, locked descriptions repeated, controlled camera, anti-artifact rules)
 * The writer returns the parts; this file checks them and assembles every video prompt itself, so a character's look
 * is the same words in every shot (never "same as before") and every prompt carries the same guardrails.
 * Pure: no server calls, so it runs in tests and in the browser.
 */
import { ACTING_STYLES, EPISODE_FX, EPISODE_LENGTHS, EPISODE_TRANSITIONS, FRAME_LABEL, MOODS, voiceInfo, type EpisodeAspect, type EpisodeLength } from "../episode-studio/plan";

export const SHOWRUNNER_KINDS = ["video", "series"] as const;
export type ShowrunnerKind = (typeof SHOWRUNNER_KINDS)[number];

/** Camera moves that video models film cleanly. Anything faster (whip-pans, crash zooms, orbits) is replaced. */
export const CAMERA_MOVES = [
  "locked-off static",
  "slow dolly-in",
  "slow dolly-out",
  "slow push-in",
  "steady medium tracking",
  "gentle pan left",
  "gentle pan right",
  "slow tilt up",
  "slow tilt down",
  "slow crane up",
  "slow crane down",
  "gentle handheld drift",
] as const;
export const FRAMINGS = ["extreme wide", "wide", "medium wide", "medium", "medium close-up", "close-up", "extreme close-up insert", "over-the-shoulder", "two-shot"] as const;

export const SHOT_SECONDS = { min: 3, max: 6 } as const;

/** Said in every video prompt. */
export const GUARDRAILS =
  "Natural, real-time human motion. Faces, hands and bodies stay stable, sharp and anatomically consistent from the first frame to the last. No whip-pans, no speed ramps, no sudden zooms. No fast, chaotic or overlapping crowds: background people stay at a distance and move slowly. No text, letters, numbers, subtitles, captions, logos, watermarks or lower-thirds anywhere in the frame.";
export const AVOID =
  "morphing faces, melting or merging faces, extra fingers, extra limbs, distorted hands, identity change, motion-blur smear, flicker, whip-pan, speed ramp, crash zoom, frozen still image, burnt-in text, subtitles, captions, watermark, logo";

export interface SrCharacter {
  key: string;
  name: string;
  /** How to say the name, for the voices: "dah-SHAWN". */
  say?: string;
  /** Name-tag line: "21 · THE LEADER". */
  role: string;
  age: string;
  face: string;
  hair: string;
  build: string;
  wardrobe: string;
  props: string;
  demeanor: string;
  /** An Azure neural voice from the Episode Studio list. */
  voice: string;
  rate: string;
}

export interface SrLocation {
  key: string;
  name: string;
  say?: string;
  description: string;
  lighting: string;
}

export interface SrLine {
  /** A character key, or "VO" for the narrator. */
  speaker: string;
  text: string;
  /** An acting style the voice can take (cheerful, whispering…). */
  style?: string;
  /** A note for the performance: "under his breath, half a laugh". */
  delivery?: string;
}

export interface SrShot {
  id: string;
  seconds: number;
  cast: string[];
  framing: string;
  /** The opening frame: who is where, what they're doing, their expression. */
  frame: string;
  /** The movement in the shot: grounded, physical, one clear action. */
  action: string;
  camera: string;
  lens: string;
  line?: SrLine;
  /** The speaker's face is on screen and talking (lips synced). */
  talking: boolean;
  /** Post-production only, never rendered into the video: a place or time super. */
  post?: { title: string; sub?: string };
  sfx?: string;
  fx?: string[];
  transition?: string;
  impacts?: number[];
}

export interface SrScene {
  number: number;
  /** INT./EXT. PLACE – TIME. */
  heading: string;
  /** The beat this scene plays: "Cold open", "Inciting incident". */
  beat: string;
  purpose: string;
  location: string;
  mood: string;
  summary: string;
  /** A title card before the scene (added in post). */
  card?: { title: string; sub?: string; style: "series" | "title" | "card" | "next" };
  shots: SrShot[];
}

export interface ShowrunnerPackage {
  id: string;
  kind: ShowrunnerKind;
  length: EpisodeLength;
  aspect: EpisodeAspect;
  prompt: string;
  title: string;
  logline: string;
  genre: string;
  tone: string;
  aesthetic: string;
  palette: string;
  lighting: string;
  pacing: string;
  music: string;
  accent: string;
  /** Series only: the show around this episode. */
  series?: { name: string; premise: string; seasonArc: string; episodes: { n: number; title: string; logline: string }[] };
  narrator?: { voice: string; rate: string };
  characters: SrCharacter[];
  locations: SrLocation[];
  pronunciations: { word: string; say: string }[];
  scenes: SrScene[];
  /** Written in Mature (18+) mode (src/lib/mature-video.ts); the episode filmed from it is mature too. */
  mature?: boolean;
  createdAt: string;
}

const clean = (s: unknown, max: number) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, max) : "");
const keyOf = (s: unknown, max = 16) => clean(s, max * 2).toUpperCase().replace(/[^A-Z0-9_]/g, "").slice(0, max);
const rateOf = (r: unknown) => (typeof r === "string" && /^[+-]?\d{1,2}%$/.test(r.trim()) ? (/^[+-]/.test(r.trim()) ? r.trim() : `+${r.trim()}`) : "+0%");
const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
/** The list entry the text names: an exact match, else the longest entry inside it ("medium close up" → "medium close-up"), else one containing it. */
const pick = <T extends string>(list: readonly T[], v: unknown, fallback: T): T => {
  const s = words(clean(v, 80));
  if (!s) return fallback;
  const byLength = [...list].sort((a, b) => b.length - a.length);
  return list.find((x) => words(x) === s) ?? byLength.find((x) => ` ${s} `.includes(` ${words(x)} `)) ?? byLength.find((x) => words(x).includes(s)) ?? fallback;
};

/** A camera move the models film cleanly: the writer's, or a slow dolly-in when it asked for something fast. */
export function cameraOf(v: unknown): string {
  const s = clean(v, 80).toLowerCase();
  if (!s || /whip|crash|snap|fast|rapid|quick|orbit|spin|360|swirl|ramp|shak/.test(s)) return "slow dolly-in";
  return pick(CAMERA_MOVES, s, "slow dolly-in");
}

/** A character's locked look: the same words in the bible and in every shot they appear in. */
export const lockedLook = (c: SrCharacter) =>
  [`${c.name}, ${c.age}`, c.face, c.hair, c.build ? `${c.build} build` : "", c.wardrobe ? `wearing ${c.wardrobe}` : "", c.props ? `signature props: ${c.props}` : ""].filter(Boolean).join("; ");

/**
 * Makes any writer output safe and complete: known voices, cast and places that exist, 3-6 second shots, one line per
 * shot, camera moves from the safe list, effects and transitions the finish knows. Throws only when nothing is left.
 */
export function normalizePackage(raw: unknown, o: { id: string; kind: ShowrunnerKind; length: EpisodeLength; aspect: EpisodeAspect; prompt: string; createdAt: string }): ShowrunnerPackage {
  const p = (raw ?? {}) as Record<string, unknown>;
  const characters: SrCharacter[] = [];
  for (const c of (Array.isArray(p.characters) ? (p.characters as Record<string, unknown>[]) : []).slice(0, 8)) {
    const key = keyOf(c.key);
    if (!key || key === "VO" || key === "N" || characters.some((x) => x.key === key)) continue;
    const ch: SrCharacter = {
      key,
      name: clean(c.name, 60) || key,
      say: clean(c.say, 60) || undefined,
      role: clean(c.role, 50).toUpperCase(),
      age: clean(c.age, 60),
      face: clean(c.face, 220),
      hair: clean(c.hair, 160),
      build: clean(c.build, 100),
      wardrobe: clean(c.wardrobe, 260),
      props: clean(c.props, 160),
      demeanor: clean(c.demeanor, 260),
      voice: "",
      rate: rateOf(c.rate),
    };
    if (!ch.face && !ch.wardrobe) continue;
    const v = clean(c.voice, 60);
    ch.voice = voiceInfo(v) ? v : /\b(woman|girl|she|her|female|mother|aunt|grandmother|wife|sister|daughter)\b/i.test(`${ch.age} ${ch.face} ${ch.hair}`) ? "en-US-NancyNeural" : "en-US-DavisNeural";
    characters.push(ch);
  }
  const keys = new Set(characters.map((c) => c.key));
  const narratorRaw = p.narrator as Record<string, unknown> | undefined;
  const narrator = narratorRaw && voiceInfo(clean(narratorRaw.voice, 60)) ? { voice: clean(narratorRaw.voice, 60), rate: rateOf(narratorRaw.rate) } : undefined;

  const locations: SrLocation[] = [];
  for (const l of (Array.isArray(p.locations) ? (p.locations as Record<string, unknown>[]) : []).slice(0, 12)) {
    const key = keyOf(l.key, 20);
    const description = clean(l.description, 400);
    if (!key || !description || locations.some((x) => x.key === key)) continue;
    locations.push({ key, name: clean(l.name, 80) || key, say: clean(l.say, 60) || undefined, description, lighting: clean(l.lighting, 240) });
  }

  const lim = EPISODE_LENGTHS[o.length];
  const ids = new Set<string>();
  let count = 0;
  const scenes: SrScene[] = [];
  for (const s of (Array.isArray(p.scenes) ? (p.scenes as Record<string, unknown>[]) : []).slice(0, 40)) {
    const locKey = keyOf(s.location, 20);
    const location = locations.find((l) => l.key === locKey)?.key ?? locations[0]?.key ?? "";
    const shots: SrShot[] = [];
    for (const sh of (Array.isArray(s.shots) ? (s.shots as Record<string, unknown>[]) : [])) {
      if (count >= lim.maxShots) break;
      const frame = clean(sh.frame, 600);
      const action = clean(sh.action, 500);
      if (!frame || !action) continue;
      let id = clean(sh.id, 10).replace(/[^A-Za-z0-9_-]/g, "") || `${scenes.length + 1}${String.fromCharCode(65 + shots.length)}`;
      while (ids.has(id)) id = `${id}x`;
      ids.add(id);
      const cast = [...new Set((Array.isArray(sh.cast) ? sh.cast : []).map((k) => keyOf(k)).filter((k) => keys.has(k)))].slice(0, 3);
      const seconds = Math.min(SHOT_SECONDS.max, Math.max(SHOT_SECONDS.min, Math.round((Number(sh.seconds) || 4) * 2) / 2));
      const lineIn = sh.line as Record<string, unknown> | undefined;
      let line: SrLine | undefined;
      if (lineIn && clean(lineIn.text, 240)) {
        const sp = keyOf(lineIn.speaker);
        const speaker = sp === "N" || sp === "NARRATOR" ? "VO" : sp;
        if (keys.has(speaker) || (speaker === "VO" && narrator)) {
          const style = clean(lineIn.style, 20).toLowerCase();
          line = { speaker, text: clean(lineIn.text, 240), style: (ACTING_STYLES as readonly string[]).includes(style) ? style : undefined, delivery: clean(lineIn.delivery, 120) || undefined };
        }
      }
      const postIn = sh.post as Record<string, unknown> | undefined;
      const fx = [...new Set((Array.isArray(sh.fx) ? sh.fx : []).map((x) => clean(x, 20).toLowerCase().replace(/[\s-]+/g, "_")))].filter((x) => (EPISODE_FX as readonly string[]).includes(x)).slice(0, 3);
      const transition = clean(sh.transition, 20).toLowerCase().replace(/[\s-]+/g, "_");
      shots.push({
        id,
        seconds,
        cast,
        framing: pick(FRAMINGS, sh.framing, "medium"),
        frame,
        action,
        camera: cameraOf(sh.camera),
        lens: clean(sh.lens, 80) || "35mm cinematic lens, shallow depth of field",
        line,
        talking: !!sh.talking && !!line && line.speaker !== "VO" && cast.includes(line.speaker),
        post: postIn && clean(postIn.title, 40) ? { title: clean(postIn.title, 40).toUpperCase(), sub: clean(postIn.sub, 60).toUpperCase() || undefined } : undefined,
        sfx: clean(sh.sfx, 200) || undefined,
        fx: fx.length ? fx : undefined,
        transition: (EPISODE_TRANSITIONS as readonly string[]).includes(transition) && transition !== "cut" ? transition : undefined,
        impacts: (Array.isArray(sh.impacts) ? sh.impacts : []).map(Number).filter((t) => t >= 0 && t < seconds).slice(0, 4),
      });
      count++;
    }
    if (!shots.length) continue;
    const cardIn = s.card as Record<string, unknown> | undefined;
    scenes.push({
      number: scenes.length + 1,
      heading: clean(s.heading, 120).toUpperCase() || `SCENE ${scenes.length + 1}`,
      beat: clean(s.beat, 60) || `Beat ${scenes.length + 1}`,
      purpose: clean(s.purpose, 300),
      location,
      mood: pick(MOODS, s.mood, "golden"),
      summary: clean(s.summary, 400),
      card: cardIn && clean(cardIn.title, 60) ? { title: clean(cardIn.title, 60).toUpperCase(), sub: clean(cardIn.sub, 60).toUpperCase() || undefined, style: (["series", "title", "card", "next"] as const).find((x) => x === cardIn.style) ?? "card" } : undefined,
      shots,
    });
  }
  if (!count) throw new Error("The writers' room came back without any filmable shots. Add a little more detail to the idea and try again.");

  const pronunciations: { word: string; say: string }[] = [];
  const addSay = (word: string, say?: string) => {
    if (word && say && !pronunciations.some((x) => x.word.toLowerCase() === word.toLowerCase())) pronunciations.push({ word, say });
  };
  for (const x of Array.isArray(p.pronunciations) ? (p.pronunciations as Record<string, unknown>[]) : []) addSay(clean(x.word, 40), clean(x.say, 60));
  for (const c of characters) addSay(c.name.replace(/"[^"]*"/g, "").replace(/\s+/g, " ").trim().split(" ")[0], c.say);
  for (const l of locations) addSay(l.name, l.say);

  const seriesIn = p.series as Record<string, unknown> | undefined;
  const title = clean(p.title, 80) || "Untitled";
  return {
    id: o.id,
    kind: o.kind,
    length: o.length,
    aspect: o.aspect,
    prompt: o.prompt,
    title,
    logline: clean(p.logline, 400),
    genre: clean(p.genre, 80),
    tone: clean(p.tone, 160),
    aesthetic: clean(p.aesthetic, 400) || "photoreal cinematic film look, anamorphic lens, natural skin texture, subtle film grain",
    palette: clean(p.palette, 240),
    lighting: clean(p.lighting, 300),
    pacing: clean(p.pacing, 300),
    music: clean(p.music, 300),
    accent: /^#[0-9a-f]{6}$/i.test(String(p.accent ?? "")) ? String(p.accent) : "#E8C470",
    series:
      o.kind === "series"
        ? {
            name: clean(seriesIn?.name, 60) || title,
            premise: clean(seriesIn?.premise, 800),
            seasonArc: clean(seriesIn?.seasonArc, 800),
            episodes: (Array.isArray(seriesIn?.episodes) ? (seriesIn!.episodes as Record<string, unknown>[]) : []).slice(0, 12).map((e, i) => ({ n: Number(e.n) || i + 1, title: clean(e.title, 80), logline: clean(e.logline, 300) })).filter((e) => e.title),
          }
        : undefined,
    narrator,
    characters,
    locations,
    pronunciations: pronunciations.slice(0, 30),
    scenes,
    createdAt: o.createdAt,
  };
}

export const allSrShots = (pkg: ShowrunnerPackage) => pkg.scenes.flatMap((s) => s.shots);
export const totalSeconds = (pkg: ShowrunnerPackage) => allSrShots(pkg).reduce((a, s) => a + s.seconds, 0);

/** One shot's standalone video prompt: every character's locked look, the place and its light, the action, the camera, the rules. */
export function shotPrompt(pkg: ShowrunnerPackage, scene: SrScene, shot: SrShot): string {
  const loc = pkg.locations.find((l) => l.key === scene.location);
  const people = shot.cast.map((k) => pkg.characters.find((c) => c.key === k)).filter((c): c is SrCharacter => !!c);
  return [
    `${shot.framing[0].toUpperCase()}${shot.framing.slice(1)} shot, ${shot.seconds} seconds, ${FRAME_LABEL[pkg.aspect]}.`,
    loc ? `Setting: ${loc.name}, ${loc.description}. Lighting: ${loc.lighting || pkg.lighting}.` : pkg.lighting ? `Lighting: ${pkg.lighting}.` : "",
    people.length ? `Characters: ${people.map((c) => `${lockedLook(c)}.`).join(" ")}` : "No main characters in this shot; any background figures stay distant and move slowly.",
    `Opening frame: ${shot.frame}.`,
    `Action: ${shot.action}.`,
    `Camera: ${shot.camera}, smooth and controlled; ${shot.lens}.`,
    `Look: ${pkg.aesthetic}.${pkg.palette ? ` Colour palette: ${pkg.palette}.` : ""}`,
    GUARDRAILS,
    `Avoid: ${AVOID}.`,
  ]
    .filter(Boolean)
    .join("\n")
    .replace(/\.\./g, ".");
}

/** "Treme" → "Treme (truh-MAY)" the first time each hard word appears, for the script page. */
function withPhonetics(text: string, pkg: ShowrunnerPackage, seen: Set<string>): string {
  let out = text;
  for (const p of pkg.pronunciations) {
    if (seen.has(p.word.toLowerCase())) continue;
    const re = new RegExp(`\\b${p.word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    if (re.test(out)) {
      out = out.replace(re, (m) => `${m} (${p.say})`);
      seen.add(p.word.toLowerCase());
    }
  }
  return out;
}

const speakerName = (pkg: ShowrunnerPackage, k: string) => (k === "VO" ? "NARRATOR (V.O.)" : pkg.characters.find((c) => c.key === k)?.key ?? k);

/** The whole package as a document, in the four parts, for copying, downloading and sharing. */
export function toMarkdown(pkg: ShowrunnerPackage): string {
  const L: string[] = [];
  const shots = allSrShots(pkg);
  L.push(`# ${pkg.title}`, "", `_${pkg.kind === "series" ? "Series" : "Video"} · ${shots.length} shots · about ${Math.round(totalSeconds(pkg))} seconds · ${pkg.aspect}_`, "");
  L.push("## 1 · Writers Room & Beat Sheet", "");
  L.push(`**Logline:** ${pkg.logline}`, "", `**Genre / tone:** ${[pkg.genre, pkg.tone].filter(Boolean).join(" · ")}`, "", `**Visual aesthetic:** ${pkg.aesthetic}`, "", `**Colour & lighting:** ${[pkg.palette, pkg.lighting].filter(Boolean).join(" · ")}`, "", `**Pacing:** ${pkg.pacing}`, "", `**Score:** ${pkg.music}`, "");
  if (pkg.series) {
    L.push(`**Series:** ${pkg.series.name}`, "", `**Premise:** ${pkg.series.premise}`, "", `**Season arc:** ${pkg.series.seasonArc}`, "");
    for (const e of pkg.series.episodes) L.push(`- **Episode ${e.n} · ${e.title}:** ${e.logline}`);
    L.push("");
  }
  L.push("### Beat sheet", "");
  for (const s of pkg.scenes) {
    L.push(`**${s.number}. ${s.beat}** · ${s.heading}${s.purpose ? ` · ${s.purpose}` : ""}`);
    for (const sh of s.shots) L.push(`- ${sh.id} · ${sh.seconds} s · ${sh.framing} · ${sh.camera}: ${sh.action}`);
    L.push("");
  }
  L.push("## 2 · Character & Location Bible", "");
  for (const c of pkg.characters) {
    L.push(`### ${c.key} · ${c.name}${c.say ? ` (say: ${c.say})` : ""}`, "");
    if (c.role) L.push(`- **Role:** ${c.role}`);
    L.push(`- **Age range:** ${c.age}`, `- **Face:** ${c.face}`, `- **Hair / style:** ${c.hair}`, `- **Build:** ${c.build}`, `- **Wardrobe:** ${c.wardrobe}`);
    if (c.props) L.push(`- **Signature props:** ${c.props}`);
    L.push(`- **Personality / demeanour:** ${c.demeanor}`, `- **Voice:** ${c.voice}${c.rate !== "+0%" ? ` (${c.rate})` : ""}`, `- **Locked description (in every shot):** ${lockedLook(c)}`, "");
  }
  if (pkg.narrator) L.push(`**Narrator:** ${pkg.narrator.voice}`, "");
  L.push("### Locations", "");
  for (const l of pkg.locations) L.push(`- **${l.name}**${l.say ? ` (say: ${l.say})` : ""}: ${l.description}. _Lighting:_ ${l.lighting}`);
  L.push("");
  if (pkg.pronunciations.length) {
    L.push("### Pronunciation guide (for the voices)", "");
    for (const p of pkg.pronunciations) L.push(`- ${p.word}: ${p.say}`);
    L.push("");
  }
  L.push("## 3 · Script", "", "_On-screen titles, name tags and captions are listed as POST notes and added in post-production, never in the video._", "");
  const seen = new Set<string>();
  for (const s of pkg.scenes) {
    if (s.card) L.push(`**TITLE CARD (post):** ${s.card.title}${s.card.sub ? ` / ${s.card.sub}` : ""}`, "");
    L.push(`### Scene ${s.number} · ${s.heading}`, "", s.summary ? withPhonetics(s.summary, pkg, seen) : "", "");
    for (const sh of s.shots) {
      L.push(`**${sh.id}** (${sh.seconds} s, ${sh.framing}) ${withPhonetics(sh.action, pkg, seen)}`);
      if (sh.line) L.push(`> **${speakerName(pkg, sh.line.speaker)}**${sh.line.delivery || sh.line.style ? ` (${[sh.line.style, sh.line.delivery].filter(Boolean).join(", ")})` : ""}: ${withPhonetics(sh.line.text, pkg, seen)}`);
      const post = [sh.post ? `super "${sh.post.title}${sh.post.sub ? ` / ${sh.post.sub}` : ""}"` : "", sh.fx?.length ? `effects: ${sh.fx.join(", ")}` : "", sh.transition ? `transition in: ${sh.transition}` : "", sh.sfx ? `sound: ${sh.sfx}` : ""].filter(Boolean);
      if (post.length) L.push(`_POST: ${post.join(" · ")}_`);
      L.push("");
    }
  }
  L.push("## 4 · Shot-by-Shot Video Prompts", "");
  for (const s of pkg.scenes)
    for (const sh of s.shots) {
      L.push(`### ${sh.id} · Scene ${s.number} · ${sh.seconds} s`, "", "```text", shotPrompt(pkg, s, sh), "```", "");
    }
  return L.join("\n").replace(/\n{3,}/g, "\n\n");
}

/** The package as an Episode Studio plan (before its checks): the cast's locked looks, first frames, motion, lines. */
export function toEpisodeRaw(pkg: ShowrunnerPackage): Record<string, unknown> {
  const beats: Record<string, unknown>[] = [];
  for (const s of pkg.scenes) {
    if (s.card) beats.push({ name: s.card.title.toLowerCase(), mood: s.mood, card: { ...s.card, seconds: 3 } });
    const loc = pkg.locations.find((l) => l.key === s.location);
    beats.push({
      name: s.beat,
      mood: s.mood,
      super: s.shots[0].post,
      shots: s.shots.map((sh) => ({
        id: sh.id,
        cast: sh.cast,
        still: `${sh.framing} shot. ${sh.frame}.${loc ? ` Setting: ${loc.name}, ${loc.description}. Lighting: ${loc.lighting || pkg.lighting}.` : ""}`,
        motion: `${sh.action}. Camera: ${sh.camera}, smooth and controlled.`,
        seconds: sh.seconds,
        line: sh.line ? { speaker: sh.line.speaker === "VO" ? "N" : sh.line.speaker, style: sh.line.style, text: sh.line.text } : undefined,
        talking: sh.talking,
        impacts: sh.impacts,
        sfx: sh.sfx,
        fx: sh.fx,
        transition: sh.transition,
      })),
    });
  }
  return {
    series: pkg.series?.name ?? pkg.title,
    title: pkg.series?.episodes[0]?.title || pkg.title,
    logline: pkg.logline,
    look: [pkg.aesthetic, pkg.palette].filter(Boolean).join(". "),
    accent: pkg.accent,
    narrator: pkg.narrator,
    cast: pkg.characters.map((c) => ({ key: c.key, name: c.name, label: c.key, role: c.role, look: lockedLook(c), voice: c.voice, rate: c.rate })),
    beats,
    music: pkg.music,
    say: pkg.pronunciations,
  };
}

/** Episode Studio's length for this many shots. */
export const lengthForShots = (n: number): EpisodeLength => (n <= EPISODE_LENGTHS.teaser.maxShots ? "teaser" : n <= EPISODE_LENGTHS.short.maxShots ? "short" : "episode");

/** A compact brief for Video Lab's idea box (2,000 characters at most). */
export function toVideoIdea(pkg: ShowrunnerPackage): string {
  const head = `${pkg.title}: ${pkg.logline}\nLook: ${pkg.aesthetic}${pkg.palette ? `; ${pkg.palette}` : ""}.\nCast: ${pkg.characters.map((c) => `${c.name} (${lockedLook(c)})`).join("; ")}.\nShots:`;
  const lines: string[] = [];
  let used = head.length;
  for (const s of pkg.scenes)
    for (const sh of s.shots) {
      const l = `\n${sh.id}. ${sh.action}${sh.line ? ` "${sh.line.text}"` : ""}`;
      if (used + l.length > 1990) return (head + lines.join("")).slice(0, 2000);
      lines.push(l);
      used += l.length;
    }
  return head + lines.join("");
}

/** A premise for Series Studio: the show, the season, the people and how they look. */
export function toSeriesPremise(pkg: ShowrunnerPackage): string {
  return [
    `${pkg.series?.name ?? pkg.title}: ${pkg.logline}`,
    pkg.series?.premise ?? "",
    pkg.series?.seasonArc ? `Season arc: ${pkg.series.seasonArc}` : "",
    pkg.series?.episodes.length ? `Episodes: ${pkg.series.episodes.map((e) => `${e.n}. ${e.title}: ${e.logline}`).join(" ")}` : "",
    `Characters: ${pkg.characters.map((c) => `${c.name} (${c.role || c.demeanor}): ${lockedLook(c)}. ${c.demeanor}`).join(" ")}`,
    `Look: ${pkg.aesthetic}. ${pkg.palette}. ${pkg.lighting}`,
  ]
    .filter(Boolean)
    .join("\n\n")
    .slice(0, 20000);
}
